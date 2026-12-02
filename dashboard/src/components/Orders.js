import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";

import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../constants/api";

const Orders = () => {
  const [allOrders, SetAllOrders] = useState([]);
  let { user } = useAuth();

  const fetchOrders = () => {
    if (!user) return;
    axios
      .get(`${API_BASE_URL}/orders/index`, {
        headers: {
          Authorization: user,
        },
      })
      .then((res) => {
        SetAllOrders(res.data || []);
      })
      .catch((err) => console.error("Error fetching orders:", err));
  };

  useEffect(() => {
    fetchOrders();

    const handleOrder = () => fetchOrders();
    window.addEventListener("orderPlaced", handleOrder);
    return () => {
      window.removeEventListener("orderPlaced", handleOrder);
    };
  }, [user]);

  return (
    <div style={{ maxWidth: "1100px" }}>
      <div style={{ marginBottom: "20px" }}>
        <h3 className="title" style={{ margin: 0 }}>
          Orders Book ({allOrders.length})
        </h3>
        <p style={{ margin: "4px 0 0 0", fontSize: "0.85rem", color: "#64748b" }}>
          Execution history for all your Buy and Sell market orders.
        </p>
      </div>

      {allOrders.length > 0 ? (
        <div className="order-table">
          <table>
            <thead>
              <tr>
                <th>Instrument</th>
                <th>Qty.</th>
                <th>Order Price</th>
                <th>Total Value</th>
                <th>Mode</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {allOrders.map((stock, index) => {
                const isBuy = stock.mode === "BUY";
                const totalVal = Number(stock.qty || 0) * Number(stock.price || 0);

                return (
                  <tr key={index}>
                    <td style={{ fontWeight: "600", color: "#0f172a" }}>{stock.name}</td>
                    <td>{stock.qty}</td>
                    <td>₹{Number(stock.price).toFixed(2)}</td>
                    <td style={{ fontWeight: "600" }}>₹{totalVal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td>
                      <span
                        style={{
                          padding: "3px 10px",
                          borderRadius: "4px",
                          fontSize: "0.72rem",
                          fontWeight: "700",
                          color: isBuy ? "#1d4ed8" : "#c2410c",
                          backgroundColor: isBuy ? "#dbeafe" : "#ffedd5",
                          letterSpacing: "0.03em",
                        }}
                      >
                        {stock.mode}
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          fontSize: "0.75rem",
                          fontWeight: "600",
                          color: "#15803d",
                        }}
                      >
                        <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#16a34a" }}></span>
                        EXECUTED
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "8px",
            padding: "48px 24px",
            textAlign: "center",
            boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
          }}
        >
          <ReceiptLongIcon style={{ fontSize: "3.5rem", color: "#cbd5e1", marginBottom: "12px" }} />
          <h4 style={{ margin: "0 0 6px 0", color: "#0f172a", fontSize: "1.1rem" }}>
            No orders placed yet
          </h4>
          <p style={{ color: "#64748b", fontSize: "0.875rem", margin: "0 0 20px 0" }}>
            Hover any stock in the Marketwatch on the left and click Buy or Sell to start trading.
          </p>
          <Link to="/" className="btn btn-blue" style={{ textDecoration: "none" }}>
            Go to Watchlist
          </Link>
        </div>
      )}
    </div>
  );
};

export default Orders;
