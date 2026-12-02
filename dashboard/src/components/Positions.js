import axios from "axios";
import React, { useEffect, useState } from "react";

import { VerticalGraph } from "./VerticalGraph";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../constants/api";

const Positions = () => {
  let [allPositions, SetAllPositions] = useState([]);
  let { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    axios
      .get(`${API_BASE_URL}/positions/index`, {
        headers: {
          Authorization: user,
        },
      })
      .then((res) => {
        SetAllPositions(res.data || []);
      })
      .catch((err) => console.error("Error fetching positions:", err));
  }, [user]);

  const labels = allPositions.map((subArray) => subArray["name"]);

  const data = {
    labels,
    datasets: [
      {
        label: "Stock Price (₹)",
        data: allPositions.map((stock) => stock.price),
        backgroundColor: "rgba(234, 88, 12, 0.6)",
        borderColor: "rgba(234, 88, 12, 1)",
        borderWidth: 1,
        borderRadius: 4,
      },
    ],
  };

  return (
    <div style={{ maxWidth: "1100px" }}>
      <div style={{ marginBottom: "20px" }}>
        <h3 className="title" style={{ margin: 0 }}>
          Positions ({allPositions.length})
        </h3>
        <p style={{ margin: "4px 0 0 0", fontSize: "0.85rem", color: "#64748b" }}>
          Intraday & F&O open market positions (squared off at end of day).
        </p>
      </div>

      <div className="order-table">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Instrument</th>
              <th>Qty.</th>
              <th>Avg.</th>
              <th>LTP</th>
              <th>P&L</th>
              <th>Chg.</th>
            </tr>
          </thead>
          <tbody>
            {allPositions.length > 0 ? (
              allPositions.map((stock, index) => {
                const currValue = stock.price * stock.qty;
                const isProfit = currValue - stock.avg * stock.qty >= 0.0;
                const profClass = isProfit ? "profit" : "loss";
                const dayClass = stock.isLoss ? "loss" : "profit";

                return (
                  <tr key={index}>
                    <td>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: "4px",
                          fontSize: "0.72rem",
                          fontWeight: "700",
                          backgroundColor: "#f1f5f9",
                          color: "#475569",
                        }}
                      >
                        {stock.product}
                      </span>
                    </td>
                    <td style={{ fontWeight: "600", color: "#0f172a" }}>{stock.name}</td>
                    <td>{stock.qty}</td>
                    <td>₹{Number(stock.avg).toFixed(2)}</td>
                    <td>₹{Number(stock.price).toFixed(2)}</td>
                    <td className={profClass} style={{ fontWeight: "600" }}>
                      {isProfit ? "+" : ""}
                      {(currValue - stock.avg * stock.qty).toFixed(2)}
                    </td>
                    <td className={dayClass}>{stock.day}</td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="7" style={{ textAlign: "center", padding: "32px", color: "#94a3b8" }}>
                  No open positions for today.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {allPositions.length > 0 && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "8px",
            padding: "24px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
          }}
        >
          <p
            style={{
              margin: "0 0 16px 0",
              fontSize: "0.8rem",
              fontWeight: "700",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "#475569",
            }}
          >
            Open Positions Exposure
          </p>
          <VerticalGraph data={data} />
        </div>
      )}
    </div>
  );
};

export default Positions;
