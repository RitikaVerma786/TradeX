require("dotenv").config();
const https = require("https");
const { StockModel } = require("../model/StockModel");
const { nseStocks } = require("../data/defaultData");

const SEEDED_SYMBOLS = new Set(nseStocks.map((s) => s.symbol.trim().toUpperCase()));

const getApiKey = () => process.env.TEJHQ_API_KEY;
const getBaseUrl = () => process.env.TEJHQ_BASE_URL || "https://api.tejhq.dev/v1";

/**
 * Fetch NSE full-market EOD snapshot for a specific YYYY-MM-DD date from TejHQ.
 * @param {string} dateStr - Date in YYYY-MM-DD format
 */
function fetchNseSnapshotForDate(dateStr) {
  return new Promise((resolve, reject) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      return reject(new Error("TEJHQ_API_KEY is not configured on the server."));
    }

    const baseUrl = getBaseUrl();
    const url = new URL(`${baseUrl}/snapshot/nse`);
    url.searchParams.set("date", dateStr);

    const req = https.request(
      url,
      {
        method: "GET",
        headers: {
          "x-api-key": apiKey,
          "User-Agent": "TradeX-Backend/1.0",
          Accept: "application/json",
        },
        timeout: 20000,
      },
      (res) => {
        let rawData = "";
        res.on("data", (chunk) => (rawData += chunk));
        res.on("end", () => {
          if (res.statusCode === 429) {
            return reject(new Error("TejHQ API rate limit exceeded. Please try again later."));
          }
          if (res.statusCode === 401 || res.statusCode === 403) {
            return reject(new Error("TejHQ API authentication failed. Please verify TEJHQ_API_KEY."));
          }
          if (res.statusCode >= 400) {
            return reject(
              new Error(`TejHQ snapshot API failed (${res.statusCode}): ${rawData.slice(0, 200)}`)
            );
          }

          try {
            const parsed = JSON.parse(rawData);
            const records = Array.isArray(parsed.data) ? parsed.data : [];
            resolve({
              date: parsed.meta?.date || dateStr,
              count: records.length,
              records,
              rateLimitRemaining: res.headers["x-ratelimit-remaining-day"] || null,
            });
          } catch (err) {
            reject(new Error(`Failed to parse TejHQ snapshot JSON: ${err.message}`));
          }
        });
      }
    );

    req.on("error", (err) => reject(new Error(`Network error calling TejHQ snapshot API: ${err.message}`)));
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("TejHQ snapshot API request timed out after 20 seconds"));
    });

    req.end();
  });
}

/**
 * Walk backwards up to maxLookbackDays to find the latest valid NSE trading snapshot.
 * Handles weekends, market holidays, and days before EOD data is published.
 */
async function findLatestAvailableSnapshot(preferredDate = null, maxLookbackDays = 10) {
  const startDate = preferredDate ? new Date(`${preferredDate}T00:00:00Z`) : new Date();
  if (Number.isNaN(startDate.getTime())) {
    throw new Error("Invalid snapshot date format. Expected YYYY-MM-DD.");
  }

  for (let offset = 0; offset <= maxLookbackDays; offset++) {
    const candidate = new Date(startDate);
    candidate.setUTCDate(candidate.getUTCDate() - offset);
    const dateStr = candidate.toISOString().split("T")[0];

    const snapshot = await fetchNseSnapshotForDate(dateStr);
    if (snapshot.records && snapshot.records.length > 0) {
      return snapshot;
    }
  }

  throw new Error(
    `No NSE market snapshot data available within the last ${maxLookbackDays} days.`
  );
}

/**
 * Ensure Stock collection uses compound unique index { symbol: 1, exchange: 1 }
 * rather than standalone { symbol: 1 }.
 */
async function ensureCompoundIndexes() {
  try {
    const indexes = await StockModel.collection.indexes();
    const legacySymbolIndex = indexes.find(
      (idx) => idx.name === "symbol_1" && idx.key && idx.key.symbol === 1 && !idx.key.exchange
    );
    if (legacySymbolIndex) {
      await StockModel.collection.dropIndex("symbol_1");
      console.log("[NSE Sync] Dropped legacy standalone symbol_1 index in favor of { symbol, exchange }.");
    }
    await StockModel.syncIndexes();
  } catch (err) {
    // Non-fatal if collection does not exist yet
    if (err.codeName !== "NamespaceNotFound") {
      console.warn("[NSE Sync] Index check warning:", err.message);
    }
  }
}

/**
 * Compute formatted EOD percentage string and isDown flag safely.
 */
function computeEodChange(closeVal, prevCloseVal) {
  const close = Number(closeVal);
  const prevClose = Number(prevCloseVal);
  if (!Number.isFinite(close) || !Number.isFinite(prevClose) || prevClose <= 0) {
    return { percent: "+0.00%", isDown: false };
  }
  const diffPct = ((close - prevClose) / prevClose) * 100;
  const formatted = `${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%`;
  return {
    percent: formatted,
    isDown: diffPct < 0,
  };
}

/**
 * Synchronize the full NSE stock catalogue from TejHQ into MongoDB using bulk upserts.
 * Strictly preserves the existing 30 seeded companies (name, sector, simulated price).
 */
async function syncNseCatalogue(options = {}) {
  await ensureCompoundIndexes();

  const snapshot = await findLatestAvailableSnapshot(options.date || null, 10);
  const syncedAt = new Date();

  // Load existing stocks once to preserve seeded metadata and prevent null overwrites
  const existingDocs = await StockModel.find({ exchange: "NSE" })
    .select("symbol name sector price isSeeded")
    .lean();
  const existingMap = new Map(existingDocs.map((doc) => [doc.symbol.toUpperCase(), doc]));

  const seenSymbols = new Set();
  const bulkOps = [];
  let preservedSeededCount = 0;

  for (const item of snapshot.records) {
    const rawSymbol = (item.symbol || "").trim().toUpperCase();
    if (!rawSymbol || seenSymbols.has(rawSymbol)) continue;
    seenSymbols.add(rawSymbol);

    const existing = existingMap.get(rawSymbol);
    const cleanName = item.name && String(item.name).trim() ? String(item.name).trim() : null;
    const cleanIsin = item.isin && String(item.isin).trim() ? String(item.isin).trim() : null;
    const cleanSeries = item.series && String(item.series).trim() ? String(item.series).trim() : null;

    const eodClose = Number(item.close ?? item.last ?? 0);
    const validPrice = Number.isFinite(eodClose) && eodClose > 0 ? Number(eodClose.toFixed(2)) : 0;
    const { percent, isDown } = computeEodChange(validPrice, item.prev_close);

    if (existing && (existing.isSeeded || SEEDED_SYMBOLS.has(rawSymbol))) {
      // Preserve seeded name, sector, and simulated price/percent untouched
      preservedSeededCount++;
      const safeMetaUpdate = {
        isSeeded: true,
        priceSource: "simulated",
        lastSyncedAt: syncedAt,
        snapshotDate: snapshot.date,
      };
      if (cleanIsin) safeMetaUpdate.isin = cleanIsin;
      if (cleanSeries) safeMetaUpdate.series = cleanSeries;

      bulkOps.push({
        updateOne: {
          filter: { symbol: rawSymbol, exchange: "NSE" },
          update: { $set: safeMetaUpdate },
          upsert: false,
        },
      });
    } else if (existing) {
      // Update existing non-seeded stock without overwriting valid fields with null/missing values
      const updateFields = {
        lastSyncedAt: syncedAt,
        snapshotDate: snapshot.date,
        priceSource: "eod_snapshot",
      };
      if (cleanName) updateFields.name = cleanName;
      if (cleanIsin) updateFields.isin = cleanIsin;
      if (cleanSeries) updateFields.series = cleanSeries;
      if (validPrice > 0) {
        updateFields.price = validPrice;
        updateFields.percent = percent;
        updateFields.isDown = isDown;
      }

      bulkOps.push({
        updateOne: {
          filter: { symbol: rawSymbol, exchange: "NSE" },
          update: { $set: updateFields },
          upsert: false,
        },
      });
    } else {
      // Insert newly discovered NSE company safely via upsert
      const insertDoc = {
        symbol: rawSymbol,
        exchange: "NSE",
        name: cleanName || rawSymbol,
        sector: "NSE Equity",
        price: validPrice,
        percent,
        isDown,
        isSeeded: false,
        priceSource: "eod_snapshot",
        lastSyncedAt: syncedAt,
        snapshotDate: snapshot.date,
      };
      if (cleanIsin) insertDoc.isin = cleanIsin;
      if (cleanSeries) insertDoc.series = cleanSeries;

      bulkOps.push({
        updateOne: {
          filter: { symbol: rawSymbol, exchange: "NSE" },
          update: { $setOnInsert: insertDoc },
          upsert: true,
        },
      });
    }
  }

  let upsertedCount = 0;
  let modifiedCount = 0;

  if (bulkOps.length > 0) {
    const result = await StockModel.bulkWrite(bulkOps, { ordered: false });
    upsertedCount = result.upsertedCount || 0;
    modifiedCount = result.modifiedCount || 0;
  }

  const totalInDb = await StockModel.countDocuments({ exchange: "NSE" });

  return {
    success: true,
    exchange: "NSE",
    snapshotDate: snapshot.date,
    syncedAt,
    totalFromApi: snapshot.records.length,
    insertedCount: upsertedCount,
    updatedCount: modifiedCount,
    preservedSeededCount,
    totalInDb,
  };
}

/**
 * Retrieve the most recent catalogue sync timestamp from MongoDB.
 */
async function getCatalogueSyncStatus() {
  const latestSynced = await StockModel.findOne({ lastSyncedAt: { $ne: null } })
    .sort({ lastSyncedAt: -1 })
    .select("lastSyncedAt snapshotDate")
    .lean();

  const totalStocks = await StockModel.countDocuments({});

  return {
    totalStocks,
    lastSyncedAt: latestSynced?.lastSyncedAt || null,
    snapshotDate: latestSynced?.snapshotDate || null,
  };
}

module.exports = {
  fetchNseSnapshotForDate,
  findLatestAvailableSnapshot,
  syncNseCatalogue,
  getCatalogueSyncStatus,
};
