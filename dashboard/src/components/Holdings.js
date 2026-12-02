import React, { useEffect, useState } from "react";
import axios from "axios";

import { VerticalGraph } from "./VerticalGraph";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../constants/api";

const Holdings = () => {
  const [allHoldings, SetAllHoldings] = useState([]);
  let { user } = useAuth();

  const fetchHoldings = () => {
    if (!user) return;
    axios
      .get(`${API_BASE_URL}/holdings/index`, {
        headers: {
          Authorization: user,
        },
      })
      .then((res) => {
        SetAllHoldings(res.data || []);
      })
      .catch((err) => console.error("Error fetching holdings:", err));
  };

  useEffect(() => {
    fetchHoldings();

    const handleOrder = () => fetchHoldings();
    window.addEventListener("orderPlaced", handleOrder);
    return () => {
      window.removeEventListener("orderPlaced", handleOrder);
    };
  }, [user]);

  const labels = allHoldings.map((subArray) => subArray["name"]);

  const data = {
    labels,
    datasets: [
      {
        label: "Stock Price (₹)",
        data: allHoldings.map((stock) => stock.price),
        backgroundColor: "rgba(56, 126, 209, 0.6)",
        borderColor: "rgba(56, 126, 209, 1)",
        borderWidth: 1,
        borderRadius: 4,
      },
    ],
  };

  const totalInvestment = allHoldings.reduce((acc, stock) => acc + (stock.avg || 0) * (stock.qty || 0), 0);
  const currentValue = allHoldings.reduce((acc, stock) => acc + (stock.price || 0) * (stock.qty || 0), 0);
  const totalPL = currentValue - totalInvestment;
  const plPercentage = totalInvestment > 0 ? (totalPL / totalInvestment) * 100 : 0;
  const isOverallProfit = totalPL >= 0;

  return (
    <div style={{ maxWidth: "1100px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
        <div>
          <h3 className="title" style={{ margin: 0 }}>
            Holdings ({allHoldings.length})
          </h3>
          <p style={{ margin: "4px 0 0 0", fontSize: "0.85rem", color: "#64748b" }}>
            Your long-term equity portfolio holdings delivered via CNC.
          </p>
        </div>
      </div>

      <div className="order-table">
        <table>
          <thead>
            <tr>
              <th>Instrument</th>
              <th>Qty.</th>
              <th>Avg. cost</th>
              <th>LTP</th>
              <th>Cur. val</th>
              <th>P&L</th>
              <th>Net chg.</th>
              <th>Day chg.</th>
            </tr>
          </thead>
          <tbody>
            {allHoldings.length > 0 ? (
              allHoldings.map((stock, index) => {
                const currValue = stock.price * stock.qty;
                const isProfit = currValue - stock.avg * stock.qty >= 0.0;
                const profClass = isProfit ? "profit" : "loss";
                const dayClass = stock.isLoss ? "loss" : "profit";

                return (
                  <tr key={index}>
                    <td style={{ fontWeight: "600", color: "#0f172a" }}>{stock.name}</td>
                    <td>{stock.qty}</td>
                    <td>₹{Number(stock.avg).toFixed(2)}</td>
                    <td>₹{Number(stock.price).toFixed(2)}</td>
                    <td style={{ fontWeight: "600" }}>₹{currValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className={profClass} style={{ fontWeight: "600" }}>
                      {isProfit ? "+" : ""}
                      {(currValue - stock.avg * stock.qty).toFixed(2)}
                    </td>
                    <td className={profClass}>{stock.net}</td>
                    <td className={dayClass}>{stock.day}</td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="8" style={{ textAlign: "center", padding: "32px", color: "#94a3b8" }}>
                  No holdings found. Buy stocks from the Marketwatch to build your portfolio.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Summary Stat Cards */}
      <div className="stat-grid" style={{ marginBottom: "24px" }}>
        <div className="stat-card">
          <p className="label">Total Investment</p>
          <h4 className="value">
            ₹{totalInvestment.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h4>
        </div>
        <div className="stat-card">
          <p className="label">Current Value</p>
          <h4 className="value">
            ₹{currentValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h4>
        </div>
        <div className="stat-card">
          <p className="label">Total P&L</p>
          <h4 className="value" style={{ color: isOverallProfit ? "#16a34a" : "#dc2626" }}>
            {isOverallProfit ? "+" : ""}₹{Math.abs(totalPL).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h4>
          <span
            style={{
              display: "inline-block",
              marginTop: "4px",
              padding: "2px 8px",
              borderRadius: "4px",
              fontSize: "0.75rem",
              fontWeight: "600",
              background: isOverallProfit ? "#dcfce7" : "#fee2e2",
              color: isOverallProfit ? "#15803d" : "#b91c1c",
            }}
          >
            {isOverallProfit ? "+" : ""}{plPercentage.toFixed(2)}%
          </span>
        </div>
      </div>

      {allHoldings.length > 0 && (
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
            Portfolio Price Distribution
          </p>
          <VerticalGraph data={data} />
        </div>
      )}
    </div>
  );
};

export default Holdings;
