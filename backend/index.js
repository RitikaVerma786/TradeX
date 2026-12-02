require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const mongoose = require("mongoose");
const app = express();
const cors = require("cors");
const bodyParser = require("body-parser");

const port = process.env.PORT || 3002;
const url = process.env.MONGO_URL;

const holdingsRoute = require("./routes/holdingsRoute");
const positionsRoute = require("./routes/positionsRoute");
const userRoute = require("./routes/userRoute");
const orderRoute = require("./routes/orderRoute");
const stockRoute = require("./routes/stockRoute");
const { PositionsModel } = require("./model/PositionsModel");
const { defaultPositions } = require("./data/defaultData");
const { seedStocks } = require("./seedStocks");

async function seedData() {
  try {
    const positionsCount = await PositionsModel.countDocuments();
    if (positionsCount === 0) {
      await PositionsModel.insertMany(defaultPositions);
      console.log("Seeded default positions into DB");
    }
    await seedStocks();
  } catch (err) {
    console.error("Seeding error:", err);
  }
}

app.use(cors());
app.use(bodyParser.json());

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    dbConnected: mongoose.connection.readyState === 1,
  });
});

app.use("/holdings", holdingsRoute);
app.use("/positions", positionsRoute);
app.use("/user", userRoute);
app.use("/orders", orderRoute);
app.use("/stocks", stockRoute);
app.use("/api/stocks", stockRoute);

// Serve compiled React trading dashboard in production / single-service mode
const dashboardBuildPath = path.join(__dirname, "..", "dashboard", "build");
if (fs.existsSync(path.join(dashboardBuildPath, "index.html"))) {
  app.use(express.static(dashboardBuildPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(dashboardBuildPath, "index.html"));
  });
}

app.listen(port, async () => {
  console.log(`App Is listening On ${port}`);
  if (!url) {
    console.error("MONGO_URL environment variable is not set!");
    return;
  }
  try {
    await mongoose.connect(url);
    console.log("Connected To DB");
    await seedData();
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
  }
});
