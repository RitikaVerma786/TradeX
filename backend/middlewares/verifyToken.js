require("dotenv").config();
const jwt = require("jsonwebtoken");

const getJwtSecret = () => process.env.secret || process.env.SECRET || "zerodha_secret_key_jwt_2024";

const verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  if (!authHeader) {
    return res.status(401).json({ error: "Needs Token" });
  }

  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
  const jwtSecret = getJwtSecret();

  jwt.verify(token, jwtSecret, (err, decoded) => {
    if (err) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    req.user = decoded;
    next();
  });
};

module.exports = { verifyToken };
