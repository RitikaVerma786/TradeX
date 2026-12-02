const { Schema } = require("mongoose");

const HistoricalPriceSchema = new Schema(
  {
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    exchange: {
      type: String,
      default: "NSE",
      uppercase: true,
      trim: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    open: {
      type: Number,
      required: true,
    },
    high: {
      type: Number,
      required: true,
    },
    low: {
      type: Number,
      required: true,
    },
    close: {
      type: Number,
      required: true,
    },
    last: {
      type: Number,
    },
    prev_close: {
      type: Number,
    },
    volume: {
      type: Number,
      default: 0,
    },
    turnover: {
      type: Number,
      default: 0,
    },
    trades: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Compound unique index on symbol and date to prevent duplicate records
HistoricalPriceSchema.index({ symbol: 1, date: 1 }, { unique: true });

module.exports = { HistoricalPriceSchema };
