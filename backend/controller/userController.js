require("dotenv").config();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { UserModel } = require("../model/UserModel");
const { StockModel } = require("../model/StockModel");
const { nseStocks } = require("../data/defaultData");

const DEFAULT_WATCHLIST_SYMBOLS = nseStocks.map((s) => s.symbol.trim().toUpperCase());

const getJwtSecret = () => process.env.secret || process.env.SECRET || "zerodha_secret_key_jwt_2024";

module.exports.register = async (req, res) => {
  try {
    const jwtSecret = getJwtSecret();
    if (!jwtSecret) {
      console.error("User registration failed: JWT secret is not configured");
      return res.status(500).json({ error: "Registration is unavailable due to server configuration" });
    }

    const username = (req.body.username || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!username || !email || !password) {
      return res.status(400).json({ error: "Username, email, and password are required" });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }

    const existingUser = await UserModel.findOne({
      email: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    });
    if (existingUser) {
      return res.status(400).json({
        error: "An account with this email already exists. Please sign in instead.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new UserModel({
      username,
      email,
      password: hashedPassword,
      funds: 100000,
    });

    const token = jwt.sign({ email: newUser.email, username: newUser.username }, jwtSecret);
    await newUser.save();
    res.status(200).json({ token, username: newUser.username, email: newUser.email, funds: newUser.funds });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(400).json({
        error: "An account with this email already exists. Please sign in instead.",
      });
    }
    console.error("User registration failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports.login = async (req, res) => {
  try {
    const jwtSecret = getJwtSecret();
    if (!jwtSecret) {
      console.error("User login failed: JWT secret is not configured");
      return res.status(500).json({ error: "Login is unavailable due to server configuration" });
    }

    const email = (req.body.email || "").trim().toLowerCase();
    if (!email || !req.body.password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await UserModel.findOne({
      email: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    });
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const passwordMatch = await bcrypt.compare(req.body.password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    if (user.funds == null) {
      user.funds = 100000;
      await user.save();
    }

    const token = jwt.sign({ email: user.email, username: user.username }, jwtSecret);
    res.status(200).json({ token, username: user.username, email: user.email, funds: user.funds });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports.profile = async (req, res) => {
  try {
    const user = await UserModel.findOne({ email: req.user.email }).select("-password");
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    if (user.funds == null) {
      user.funds = 100000;
      await user.save();
    }
    res.status(200).json({
      username: user.username,
      email: user.email,
      funds: user.funds,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports.getFunds = async (req, res) => {
  try {
    const user = await UserModel.findOne({ email: req.user.email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    if (user.funds == null) {
      user.funds = 100000;
      await user.save();
    }
    res.status(200).json({ funds: user.funds });
  } catch (error) {
    console.error("Error fetching funds:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports.updateFunds = async (req, res) => {
  try {
    const { amount, type } = req.body;
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: "Please enter a valid amount greater than 0" });
    }

    const user = await UserModel.findOne({ email: req.user.email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (user.funds == null) {
      user.funds = 100000;
    }

    if (type === "ADD") {
      user.funds += numAmount;
    } else if (type === "WITHDRAW") {
      if (numAmount > user.funds) {
        return res.status(400).json({
          error: `Insufficient available margin! Available: ₹${user.funds.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
        });
      }
      user.funds -= numAmount;
    } else {
      return res.status(400).json({ error: "Invalid transaction type (must be ADD or WITHDRAW)" });
    }

    await user.save();
    res.status(200).json({
      funds: user.funds,
      message: `Successfully ${type === "ADD" ? "added" : "withdrawn"} ₹${numAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
    });
  } catch (error) {
    console.error("Error updating funds:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports.getWatchlist = async (req, res) => {
  try {
    const user = await UserModel.findOne({ email: req.user.email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (!user.watchlistInitialized) {
      user.watchlist = [...DEFAULT_WATCHLIST_SYMBOLS];
      user.watchlistInitialized = true;
      await user.save();
    }

    const symbols = (user.watchlist || []).map((s) => s.toUpperCase());
    if (symbols.length === 0) {
      return res.json({ watchlist: [], count: 0 });
    }

    const stockDocs = await StockModel.find({ symbol: { $in: symbols } }).lean();
    const stockMap = new Map(stockDocs.map((s) => [s.symbol.toUpperCase(), s]));
    const orderedStocks = symbols.map((sym) => stockMap.get(sym)).filter(Boolean);

    res.json({ watchlist: orderedStocks, count: orderedStocks.length });
  } catch (error) {
    console.error("Error fetching watchlist:", error);
    res.status(500).json({ error: "Failed to fetch watchlist" });
  }
};

module.exports.addToWatchlist = async (req, res) => {
  try {
    const cleanSymbol = (req.body?.symbol || "").trim().toUpperCase();
    if (!cleanSymbol) {
      return res.status(400).json({ error: "Stock symbol is required" });
    }

    const stock = await StockModel.findOne({ symbol: cleanSymbol }).lean();
    if (!stock) {
      return res.status(404).json({ error: `Stock '${cleanSymbol}' not found in catalogue` });
    }

    const user = await UserModel.findOne({ email: req.user.email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (!user.watchlistInitialized) {
      user.watchlist = [...DEFAULT_WATCHLIST_SYMBOLS];
      user.watchlistInitialized = true;
    }

    if (!user.watchlist.includes(cleanSymbol)) {
      user.watchlist.unshift(cleanSymbol);
    }
    await user.save();

    res.json({
      message: `${cleanSymbol} added to Market Watch`,
      symbol: cleanSymbol,
      stock,
    });
  } catch (error) {
    console.error("Error adding to watchlist:", error);
    res.status(500).json({ error: "Failed to add stock to watchlist" });
  }
};

module.exports.removeFromWatchlist = async (req, res) => {
  try {
    const cleanSymbol = (req.params?.symbol || "").trim().toUpperCase();
    if (!cleanSymbol) {
      return res.status(400).json({ error: "Stock symbol is required" });
    }

    const user = await UserModel.findOne({ email: req.user.email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (!user.watchlistInitialized) {
      user.watchlist = [...DEFAULT_WATCHLIST_SYMBOLS];
      user.watchlistInitialized = true;
    }

    user.watchlist = user.watchlist.filter((sym) => sym.toUpperCase() !== cleanSymbol);
    await user.save();

    res.json({
      message: `${cleanSymbol} removed from Market Watch`,
      symbol: cleanSymbol,
    });
  } catch (error) {
    console.error("Error removing from watchlist:", error);
    res.status(500).json({ error: "Failed to remove stock from watchlist" });
  }
};
