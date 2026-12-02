const { StockModel } = require("../model/StockModel");
const { getHistoricalPrices } = require("../services/tejHqService");
const { syncNseCatalogue, getCatalogueSyncStatus } = require("../services/nseCatalogueService");

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports.index = async (req, res) => {
  try {
    const hasPaginationParams = req.query.page !== undefined || req.query.limit !== undefined;
    // Preserve legacy array response for GET /stocks when no pagination params are requested
    if (req.baseUrl === "/stocks" && !hasPaginationParams) {
      const stocks = await StockModel.find({}).sort({ isSeeded: -1, symbol: 1 }).limit(100).lean();
      return res.json(stocks);
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;

    const [stocks, total, syncStatus] = await Promise.all([
      StockModel.find({})
        .sort({ isSeeded: -1, symbol: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StockModel.countDocuments({}),
      getCatalogueSyncStatus(),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({
      data: stocks,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasMore: page < totalPages,
      },
      lastSyncedAt: syncStatus.lastSyncedAt,
      snapshotDate: syncStatus.snapshotDate,
    });
  } catch (err) {
    console.error("Error fetching stocks:", err);
    res.status(500).json({ error: "Failed to fetch stocks" });
  }
};

module.exports.searchStocks = async (req, res) => {
  try {
    const rawQuery = (req.query.q || "").trim();
    if (!rawQuery) {
      return res.status(400).json({ error: "Search query parameter 'q' is required" });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const escaped = escapeRegex(rawQuery);
    const containsRegex = new RegExp(escaped, "i");
    const upperQuery = rawQuery.toUpperCase();

    const filter = {
      $or: [
        { symbol: containsRegex },
        { name: containsRegex },
        { sector: containsRegex },
      ],
    };

    const [allMatches, total] = await Promise.all([
      StockModel.find(filter).lean(),
      StockModel.countDocuments(filter),
    ]);

    // Rank exact symbol match first, then prefix symbol match, then seeded, then alphabetical
    allMatches.sort((a, b) => {
      const symA = (a.symbol || "").toUpperCase();
      const symB = (b.symbol || "").toUpperCase();
      const exactA = symA === upperQuery ? 0 : 1;
      const exactB = symB === upperQuery ? 0 : 1;
      if (exactA !== exactB) return exactA - exactB;

      const prefixA = symA.startsWith(upperQuery) ? 0 : 1;
      const prefixB = symB.startsWith(upperQuery) ? 0 : 1;
      if (prefixA !== prefixB) return prefixA - prefixB;

      const seededA = a.isSeeded ? 0 : 1;
      const seededB = b.isSeeded ? 0 : 1;
      if (seededA !== seededB) return seededA - seededB;

      return symA.localeCompare(symB);
    });

    const paginatedData = allMatches.slice(skip, skip + limit);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({
      query: rawQuery,
      data: paginatedData,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasMore: page < totalPages,
      },
    });
  } catch (err) {
    console.error("Error searching stocks:", err);
    res.status(500).json({ error: "Failed to search stocks" });
  }
};

module.exports.getBySymbol = async (req, res) => {
  try {
    const symbol = (req.params.symbol || "").trim().toUpperCase();
    if (!symbol) {
      return res.status(400).json({ error: "Stock symbol is required" });
    }
    const stock = await StockModel.findOne({ symbol }).lean();
    if (!stock) {
      return res.status(404).json({ error: `Stock '${symbol}' not found` });
    }
    res.json(stock);
  } catch (err) {
    console.error("Error fetching stock by symbol:", err);
    res.status(500).json({ error: "Failed to fetch stock" });
  }
};

module.exports.syncCatalogue = async (req, res) => {
  try {
    const requestedDate = (req.body?.date || req.query?.date || "").trim() || null;
    if (requestedDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
      return res.status(400).json({ error: "Invalid date format. Expected YYYY-MM-DD." });
    }

    const result = await syncNseCatalogue({ date: requestedDate });
    res.json({
      message: `Synchronized ${result.totalInDb} NSE stocks (snapshot date: ${result.snapshotDate})`,
      ...result,
    });
  } catch (err) {
    console.error("Error synchronizing NSE catalogue:", err.message);
    const statusCode = err.message.includes("rate limit")
      ? 429
      : err.message.includes("authentication")
      ? 502
      : err.message.includes("Invalid")
      ? 400
      : 500;
    res.status(statusCode).json({
      error: err.message || "Failed to synchronize NSE stock catalogue",
    });
  }
};

module.exports.getHistory = async (req, res) => {
  try {
    const { symbol } = req.params;
    const { range, refresh } = req.query;

    if (!symbol) {
      return res.status(400).json({ error: "Stock symbol is required" });
    }

    const result = await getHistoricalPrices(symbol, { range, refresh });
    res.json(result);
  } catch (err) {
    console.error(`Error in getHistory for ${req.params.symbol}:`, err.message);
    const statusCode = err.message.includes("rate limit") ? 429 : 500;
    res.status(statusCode).json({
      error: err.message || "Failed to retrieve historical stock data",
      symbol: req.params.symbol ? req.params.symbol.toUpperCase() : undefined,
    });
  }
};
