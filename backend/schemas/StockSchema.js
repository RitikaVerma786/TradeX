const { Schema } = require("mongoose");

const StockSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    exchange: {
      type: String,
      default: "NSE",
      uppercase: true,
      trim: true,
    },
    sector: {
      type: String,
      default: "General",
      trim: true,
    },
    isin: {
      type: String,
      trim: true,
    },
    series: {
      type: String,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      default: 0,
    },
    percent: {
      type: String,
      default: "+0.00%",
    },
    isDown: {
      type: Boolean,
      default: false,
    },
    priceSource: {
      type: String,
      enum: ["simulated", "eod_snapshot"],
      default: "simulated",
    },
    isSeeded: {
      type: Boolean,
      default: false,
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
    snapshotDate: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// Unique compound index on symbol + exchange to prevent duplicate listings
StockSchema.index({ symbol: 1, exchange: 1 }, { unique: true });
StockSchema.index({ name: 1 });

module.exports = { StockSchema };
