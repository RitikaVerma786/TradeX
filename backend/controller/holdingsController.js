const { HoldingsModel } = require("../model/HoldingsModel");
const { UserModel } = require("../model/UserModel");

module.exports.index = async (req, res) => {
  try {
    const user = await UserModel.findOne({ email: req.user.email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const userHoldings = await HoldingsModel.find({ userId: user._id });
    res.json(userHoldings);
  } catch (error) {
    console.error("Error fetching holdings:", error);
    res.status(500).json({ error: "Failed to fetch holdings" });
  }
};
