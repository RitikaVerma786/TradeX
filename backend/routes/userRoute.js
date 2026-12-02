const express = require("express");
const router = express.Router();

const {
  register,
  login,
  profile,
  getFunds,
  updateFunds,
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
} = require("../controller/userController");
const { verifyToken } = require("../middlewares/verifyToken");

router.post("/register", register);
router.post("/login", login);
router.get("/profile", verifyToken, profile);
router.get("/funds", verifyToken, getFunds);
router.post("/funds", verifyToken, updateFunds);
router.get("/watchlist", verifyToken, getWatchlist);
router.post("/watchlist", verifyToken, addToWatchlist);
router.delete("/watchlist/:symbol", verifyToken, removeFromWatchlist);

module.exports = router;
