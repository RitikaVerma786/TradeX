require("dotenv").config();
const mongoose = require("mongoose");
const { StockModel } = require("./model/StockModel");
const { nseStocks } = require("./data/defaultData");

async function seedStocks() {
  try {
    const url = process.env.MONGO_URL || "mongodb://localhost:27017";
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(url);
      console.log("Connected to MongoDB for stock seeding at:", url);
    }

    console.log(`Starting idempotent seeding for ${nseStocks.length} NSE companies...`);

    let upsertedCount = 0;
    for (const stock of nseStocks) {
      const formattedStock = {
        name: stock.name.trim(),
        symbol: stock.symbol.trim().toUpperCase(),
        exchange: stock.exchange ? stock.exchange.trim().toUpperCase() : "NSE",
        sector: stock.sector ? stock.sector.trim() : "General",
        price: Number(stock.price),
        percent: stock.percent || "+0.00%",
        isDown: Boolean(stock.isDown),
        isSeeded: true,
        priceSource: "simulated",
      };

      await StockModel.findOneAndUpdate(
        { symbol: formattedStock.symbol, exchange: formattedStock.exchange },
        { $set: formattedStock },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      upsertedCount++;
    }

    const totalInDb = await StockModel.countDocuments();
    console.log(`✅ Stock seeding completed successfully!`);
    console.log(`   - Seeded/verified: ${upsertedCount} companies`);
    console.log(`   - Total stocks currently in DB: ${totalInDb}`);

    return { success: true, count: totalInDb };
  } catch (error) {
    console.error("❌ Stock seeding error:", error);
    throw error;
  }
}

if (require.main === module) {
  seedStocks()
    .then(async () => {
      console.log("Closing database connection...");
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Seeding script failed:", err);
      await mongoose.disconnect();
      process.exit(1);
    });
}

module.exports = { seedStocks };
