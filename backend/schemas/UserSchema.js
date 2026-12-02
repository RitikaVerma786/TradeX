const { Schema } = require("mongoose");

const UserSchema = new Schema({
  username: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
  },
  funds: {
    type: Number,
    default: 100000,
  },
  orders: [
    {
      type: Schema.Types.ObjectId,
      ref: "order",
    },
  ],
  watchlist: [
    {
      type: String,
      uppercase: true,
      trim: true,
    },
  ],
  watchlistInitialized: {
    type: Boolean,
    default: false,
  },
});

UserSchema.index({ email: 1 }, { unique: true });

module.exports = { UserSchema };
