const { OrdersModel } = require("../model/OrdersModel");
const { UserModel } = require("../model/UserModel");
const { HoldingsModel } = require("../model/HoldingsModel");

module.exports.create = async (req, res) => {
  try {
    const { name, qty, price, mode } = req.body;
    const orderQty = Number(qty);
    const orderPrice = Number(price);

    if (!name) {
      return res.status(400).json({ error: "Stock name is required" });
    }
    if (!orderQty || orderQty <= 0) {
      return res.status(400).json({ error: "Please enter a valid quantity greater than 0" });
    }
    if (!orderPrice || orderPrice <= 0) {
      return res.status(400).json({ error: "Please enter a valid price greater than 0" });
    }
    const cleanMode = (mode || "BUY").toUpperCase();
    if (cleanMode !== "BUY" && cleanMode !== "SELL") {
      return res.status(400).json({ error: "Invalid order mode (must be BUY or SELL)" });
    }

    const user = await UserModel.findOne({ email: req.user.email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (user.funds == null) {
      user.funds = 100000;
    }

    const totalCost = Number((orderQty * orderPrice).toFixed(2));

    // Fetch existing user holdings (starts empty until user buys shares)
    const userHoldings = await HoldingsModel.find({ userId: user._id });

    const stockUpper = name.toUpperCase();
    const holding = userHoldings.find((h) => h.name.toUpperCase() === stockUpper);

    if (cleanMode === "BUY") {
      // Validate sufficient funds
      if (user.funds < totalCost) {
        return res.status(400).json({
          error: `Insufficient funds! Required: ₹${totalCost.toLocaleString("en-IN", {
            minimumFractionDigits: 2,
          })}, Available margin: ₹${user.funds.toLocaleString("en-IN", {
            minimumFractionDigits: 2,
          })}`,
        });
      }

      // Deduct funds
      user.funds = Number((user.funds - totalCost).toFixed(2));

      // Update or create holding
      if (holding) {
        const prevCost = holding.qty * holding.avg;
        const newQty = holding.qty + orderQty;
        const newAvg = (prevCost + totalCost) / newQty;
        const netPercent = (((orderPrice - newAvg) / newAvg) * 100).toFixed(2);

        holding.qty = newQty;
        holding.avg = Number(newAvg.toFixed(2));
        holding.price = orderPrice;
        holding.net = (Number(netPercent) >= 0 ? "+" : "") + netPercent + "%";
        holding.isLoss = Number(netPercent) < 0;
        await holding.save();
      } else {
        await HoldingsModel.create({
          userId: user._id,
          userEmail: user.email,
          name: stockUpper,
          qty: orderQty,
          avg: orderPrice,
          price: orderPrice,
          net: "+0.00%",
          day: "+0.00%",
          isLoss: false,
        });
      }
    } else if (cleanMode === "SELL") {
      // Validate sufficient shares to sell
      if (!holding || holding.qty < orderQty) {
        const owned = holding ? holding.qty : 0;
        return res.status(400).json({
          error: `Cannot sell! You only own ${owned} share(s) of ${stockUpper} (attempted to sell ${orderQty}).`,
        });
      }

      // Add funds from sale proceeds
      user.funds = Number((user.funds + totalCost).toFixed(2));

      // Update or remove holding
      if (holding.qty === orderQty) {
        await HoldingsModel.findByIdAndDelete(holding._id);
      } else {
        holding.qty -= orderQty;
        holding.price = orderPrice;
        const netPercent = (((orderPrice - holding.avg) / holding.avg) * 100).toFixed(2);
        holding.net = (Number(netPercent) >= 0 ? "+" : "") + netPercent + "%";
        holding.isLoss = Number(netPercent) < 0;
        await holding.save();
      }
    }

    // Save order
    const newOrder = new OrdersModel({
      name: stockUpper,
      qty: orderQty,
      price: orderPrice,
      mode: cleanMode,
      status: "EXECUTED",
    });
    const savedOrder = await newOrder.save();

    user.orders.push(savedOrder._id);
    await user.save();

    res.json({
      status: "Success",
      message: `Order executed: ${cleanMode} ${orderQty} ${stockUpper} @ ₹${orderPrice.toFixed(2)}`,
      funds: user.funds,
    });
  } catch (err) {
    console.error("Order execution error:", err);
    res.status(500).json({ error: "Order execution failed" });
  }
};

module.exports.index = async (req, res) => {
  try {
    const user = await UserModel.findOne({ email: req.user.email }).populate("orders");
    let orders = user && user.orders ? [...user.orders].reverse() : [];

    const { symbol, status } = req.query;
    if (symbol) {
      const cleanSymbol = symbol.trim().toUpperCase();
      orders = orders.filter((o) => o.name && o.name.toUpperCase() === cleanSymbol);
    }
    if (status) {
      const cleanStatus = status.trim().toUpperCase();
      orders = orders.filter((o) => (o.status || "EXECUTED").toUpperCase() === cleanStatus);
    }

    res.json(orders);
  } catch (err) {
    console.error("Error fetching orders:", err);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
};
