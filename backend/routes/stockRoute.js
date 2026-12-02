const express = require("express");
const router = express.Router();
const {
  index,
  searchStocks,
  getBySymbol,
  syncCatalogue,
  getHistory,
} = require("../controller/stockController");
const { verifyToken } = require("../middlewares/verifyToken");

router.get("/", index);
router.get("/all", index);
router.get("/search", searchStocks);
router.post("/sync", verifyToken, syncCatalogue);
router.get("/:symbol/history", getHistory);
router.get("/:symbol", getBySymbol);

module.exports = router;
