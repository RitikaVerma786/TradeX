const { model } = require("mongoose");
const { HistoricalPriceSchema } = require("../schemas/HistoricalPriceSchema");

const HistoricalPriceModel = model("historical_price", HistoricalPriceSchema);

module.exports = { HistoricalPriceModel };
