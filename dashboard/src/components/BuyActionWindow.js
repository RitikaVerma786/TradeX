import React, { useState, useEffect, useContext } from "react";
import axios from "axios";

import GeneralContext from "./GeneralContext";
import "./BuyActionWindow.css";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../constants/api";
import { watchlist } from "../data/data";

const BuyActionWindow = ({ uid, mode = "BUY", stockData = null }) => {
  const fallbackStock = watchlist.find((s) => s.symbol === uid || s.name === uid);
  const [resolvedStock, setResolvedStock] = useState(stockData || fallbackStock || null);
  const currentStock = resolvedStock;
  const [stockQuantity, setStockQuantity] = useState(1);
  const [stockPrice, setStockPrice] = useState(
    (stockData && stockData.price) || (fallbackStock && fallbackStock.price) || 0.0
  );
  const [availableFunds, setAvailableFunds] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const { user } = useAuth();
  const { closeBuyWindow } = useContext(GeneralContext);

  useEffect(() => {
    if (stockData) {
      setResolvedStock(stockData);
      if (stockData.price) setStockPrice(stockData.price);
      return;
    }
    if (fallbackStock) {
      setResolvedStock(fallbackStock);
      if (fallbackStock.price) setStockPrice(fallbackStock.price);
      return;
    }
    if (uid) {
      axios
        .get(`${API_BASE_URL}/api/stocks/${encodeURIComponent(uid)}`)
        .then((res) => {
          if (res.data) {
            setResolvedStock(res.data);
            if (res.data.price) setStockPrice(res.data.price);
          }
        })
        .catch((err) => console.warn("Could not fetch stock details:", err.message));
    }
  }, [uid, stockData, fallbackStock]);

  useEffect(() => {
    if (!user) return;
    axios
      .get(`${API_BASE_URL}/user/funds`, {
        headers: { Authorization: user },
      })
      .then((res) => {
        if (res.data && res.data.funds !== undefined) {
          setAvailableFunds(res.data.funds);
        }
      })
      .catch((err) => console.error("Error fetching funds for window:", err));
  }, [user]);

  const marginRequired = (Number(stockQuantity || 0) * Number(stockPrice || 0)).toFixed(2);
  const isInsufficient = mode === "BUY" && availableFunds !== null && Number(marginRequired) > availableFunds;

  const handleOrderClick = async () => {
    if (!stockQuantity || Number(stockQuantity) <= 0) {
      setErrorMsg("Please enter a valid quantity greater than 0");
      return;
    }
    if (!stockPrice || Number(stockPrice) <= 0) {
      setErrorMsg("Please enter a valid price greater than 0");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      await axios.post(
        `${API_BASE_URL}/orders/create`,
        {
          name: currentStock?.symbol || uid,
          qty: Number(stockQuantity),
          price: Number(stockPrice),
          mode: mode || "BUY",
        },
        {
          headers: {
            Authorization: user,
          },
        }
      );

      window.dispatchEvent(
        new CustomEvent("orderPlaced", {
          detail: { name: uid, mode, qty: Number(stockQuantity), price: Number(stockPrice) },
        })
      );

      closeBuyWindow();
    } catch (error) {
      setErrorMsg(error.response?.data?.error || "Failed to place order");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container" id="buy-window" draggable="true">
      <div className={`header ${mode === "SELL" ? "header-sell" : ""}`}>
        <h3>
          {mode} {uid} <span>NSE ₹{currentStock ? currentStock.price.toFixed(2) : Number(stockPrice).toFixed(2)}</span>
        </h3>
      </div>
      <div className="regular-order">
        {errorMsg && <p style={{ color: "red", fontSize: "0.8rem", margin: "0 0 10px 0" }}>{errorMsg}</p>}
        {isInsufficient && !errorMsg && (
          <p style={{ color: "#d32f2f", fontSize: "0.75rem", margin: "0 0 10px 0" }}>
            Warning: Margin required exceeds available balance
          </p>
        )}
        <div className="inputs">
          <fieldset>
            <legend>Qty.</legend>
            <input
              type="number"
              name="qty"
              id="qty"
              min="1"
              onChange={(e) => setStockQuantity(e.target.value)}
              value={stockQuantity}
            />
          </fieldset>
          <fieldset>
            <legend>Price</legend>
            <input
              type="number"
              name="price"
              id="price"
              step="0.05"
              onChange={(e) => setStockPrice(e.target.value)}
              value={stockPrice}
            />
          </fieldset>
        </div>
      </div>

      <div className="buttons">
        <span style={{ fontSize: "0.8rem", color: "#555", display: "flex", flexDirection: "column" }}>
          <span>Margin required ₹{marginRequired}</span>
          {availableFunds !== null && (
            <span style={{ fontSize: "0.72rem", color: isInsufficient ? "#d32f2f" : "#777" }}>
              Avail: ₹{Number(availableFunds).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          )}
        </span>
        <div>
          <button
            className={`btn ${mode === "SELL" ? "btn-orange" : "btn-blue"}`}
            onClick={handleOrderClick}
            disabled={isSubmitting}
            style={{ border: "none", cursor: "pointer" }}
          >
            {isSubmitting ? "Placing..." : mode}
          </button>
          <button
            className="btn btn-grey"
            onClick={closeBuyWindow}
            style={{ border: "none", cursor: "pointer" }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default BuyActionWindow;
