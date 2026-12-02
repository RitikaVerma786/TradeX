const { Schema } = require("mongoose");

const OrdersSchema = new Schema({
  name: String,
  qty: Number,
  price: Number,
  mode: String,
  status: {
    type: String,
    enum: ["EXECUTED", "PENDING", "CANCELLED"],
    default: "EXECUTED",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = { OrdersSchema };
