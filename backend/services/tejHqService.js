require("dotenv").config();
const https = require("https");
const { HistoricalPriceModel } = require("../model/HistoricalPriceModel");

const getApiKey = () => process.env.TEJHQ_API_KEY;
const getBaseUrl = () => process.env.TEJHQ_BASE_URL || "https://api.tejhq.dev/v1";

/**
 * Fetch raw historical OHLCV data from TejHQ API
 * @param {string} symbol - NSE ticker symbol (e.g., "INFY")
 * @param {object} [options] - Optional from/to date strings in YYYY-MM-DD
 */
function fetchFromTejHq(symbol, options = {}) {
  return new Promise((resolve, reject) => {
    if (!symbol) {
      return reject(new Error("Stock symbol is required"));
    }

    const cleanSymbol = symbol.trim().toUpperCase();
    const apiKey = getApiKey();
    if (!apiKey) {
      return reject(new Error("TEJHQ_API_KEY is not configured on the server."));
    }
    const baseUrl = getBaseUrl();

    // Default to last 365 days if no dates provided to ensure 1M, 3M, 6M ranges are covered
    const toDate = options.to || new Date().toISOString().split("T")[0];
    const fromDateObj = new Date();
    fromDateObj.setDate(fromDateObj.getDate() - 365);
    const fromDate = options.from || fromDateObj.toISOString().split("T")[0];

    const url = new URL(`${baseUrl}/ohlcv/nse/${cleanSymbol}`);
    url.searchParams.set("from", fromDate);
    url.searchParams.set("to", toDate);

    const reqOptions = {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
        "User-Agent": "TradeX-Backend/1.0",
        Accept: "application/json",
      },
      timeout: 15000,
    };

    const req = https.request(url, reqOptions, (res) => {
      let rawData = "";
      res.on("data", (chunk) => (rawData += chunk));
      res.on("end", () => {
        if (res.statusCode === 429) {
          return reject(new Error("TejHQ API rate limit exceeded. Please try again shortly."));
        }
        if (res.statusCode === 401 || res.statusCode === 403) {
          return reject(new Error("TejHQ API authentication failed. Please verify API key."));
        }
        if (res.statusCode >= 400) {
          return reject(new Error(`TejHQ API request failed with status ${res.statusCode}: ${rawData.slice(0, 200)}`));
        }

        try {
          const parsed = JSON.parse(rawData);
          const records = Array.isArray(parsed.data) ? parsed.data : [];
          resolve({
            symbol: cleanSymbol,
            count: records.length,
            records,
            meta: parsed.meta || {},
          });
        } catch (parseError) {
          reject(new Error(`Failed to parse TejHQ API response: ${parseError.message}`));
        }
      });
    });

    req.on("error", (err) => reject(new Error(`Network error calling TejHQ API: ${err.message}`)));
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("TejHQ API request timed out after 15 seconds"));
    });

    req.end();
  });
}

/**
 * Bulk upsert historical prices into MongoDB safely avoiding duplicates
 * @param {string} symbol
 * @param {Array} records
 */
async function saveHistoricalPrices(symbol, records) {
  if (!records || records.length === 0) {
    return { upsertedCount: 0, total: 0 };
  }

  const cleanSymbol = symbol.trim().toUpperCase();

  const bulkOps = records.map((record) => {
    return {
      updateOne: {
        filter: {
          symbol: cleanSymbol,
          date: record.date,
        },
        update: {
          $set: {
            symbol: cleanSymbol,
            exchange: "NSE",
            date: record.date,
            open: Number(record.open),
            high: Number(record.high),
            low: Number(record.low),
            close: Number(record.close),
            last: record.last != null ? Number(record.last) : Number(record.close),
            prev_close: record.prev_close != null ? Number(record.prev_close) : undefined,
            volume: Number(record.volume || 0),
            turnover: Number(record.turnover || 0),
            trades: Number(record.trades || 0),
          },
        },
        upsert: true,
      },
    };
  });

  const writeResult = await HistoricalPriceModel.bulkWrite(bulkOps, { ordered: false });
  return {
    upsertedCount: writeResult.upsertedCount,
    modifiedCount: writeResult.modifiedCount,
    matchedCount: writeResult.matchedCount,
    total: records.length,
  };
}

/**
 * Retrieve historical prices with caching and range filtering
 * @param {string} symbol - NSE ticker symbol
 * @param {object} [options] - { range: '1M'|'3M'|'6M'|'ALL', refresh: boolean }
 */
async function getHistoricalPrices(symbol, options = {}) {
  const cleanSymbol = (symbol || "").trim().toUpperCase();
  if (!cleanSymbol) {
    throw new Error("Symbol is required");
  }

  const range = (options.range || "ALL").toUpperCase();
  const shouldRefresh = options.refresh === true || options.refresh === "true";

  // Check how many records we currently store for this stock
  const existingCount = await HistoricalPriceModel.countDocuments({ symbol: cleanSymbol });

  let wasFetched = false;
  if (existingCount === 0 || shouldRefresh) {
    try {
      console.log(`[TejHQ Service] Fetching live historical data for ${cleanSymbol} from API...`);
      const apiResponse = await fetchFromTejHq(cleanSymbol);
      if (apiResponse.records && apiResponse.records.length > 0) {
        await saveHistoricalPrices(cleanSymbol, apiResponse.records);
        wasFetched = true;
      }
    } catch (apiError) {
      // If API fails but we already have stored records, fall back to stored records gracefully
      if (existingCount > 0) {
        console.warn(`[TejHQ Service] API fetch failed for ${cleanSymbol}, falling back to DB cache:`, apiError.message);
      } else {
        throw apiError;
      }
    }
  }

  // Determine date boundary based on requested range
  let dateQuery = {};
  if (range === "1D" || range === "1W" || range === "1M" || range === "3M" || range === "6M") {
    // Find latest date in DB for this symbol
    const latestDoc = await HistoricalPriceModel.findOne({ symbol: cleanSymbol }).sort({ date: -1 }).select("date").lean();
    if (latestDoc && latestDoc.date) {
      const anchorDate = new Date(latestDoc.date);
      let days = 30;
      if (range === "1D") days = 3; // Covers latest session(s) even over weekend
      else if (range === "1W") days = 7;
      else if (range === "1M") days = 30;
      else if (range === "3M") days = 90;
      else if (range === "6M") days = 180;

      anchorDate.setDate(anchorDate.getDate() - days);
      const cutoffDate = anchorDate.toISOString().split("T")[0];
      dateQuery = { date: { $gte: cutoffDate } };
    }
  }

  const records = await HistoricalPriceModel.find({
    symbol: cleanSymbol,
    ...dateQuery,
  })
    .sort({ date: 1 })
    .select("date open high low close volume turnover trades -_id")
    .lean();

  return {
    symbol: cleanSymbol,
    exchange: "NSE",
    range,
    count: records.length,
    source: wasFetched ? "tejhq_api" : "database_cache",
    data: records,
  };
}

module.exports = {
  fetchFromTejHq,
  saveHistoricalPrices,
  getHistoricalPrices,
};
