import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import PieChartIcon from "@mui/icons-material/PieChart";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../constants/api";

const getUserInfo = (token) => {
  if (!token) return { username: "Trader" };
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return {
      username: payload.username || payload.email?.split("@")[0] || "Trader",
    };
  } catch {
    return { username: "Trader" };
  }
};

const Summary = () => {
  const { user } = useAuth();
  const userInfo = getUserInfo(user);
  const [holdings, setHoldings] = useState([]);
  const [funds, setFunds] = useState(100000);

  const fetchData = useCallback(() => {
    if (!user) return;
    axios
      .get(`${API_BASE_URL}/holdings/index`, {
        headers: { Authorization: user },
      })
      .then((res) => {
        setHoldings(res.data || []);
      })
      .catch((err) => {
        console.error("Error fetching holdings for summary:", err);
      });

    axios
      .get(`${API_BASE_URL}/user/funds`, {
        headers: { Authorization: user },
      })
      .then((res) => {
        if (res.data && res.data.funds !== undefined) {
          setFunds(res.data.funds);
        }
      })
      .catch((err) => {
        console.error("Error fetching funds for summary:", err);
      });
  }, [user]);

  useEffect(() => {
    fetchData();

    const handleUpdate = () => fetchData();
    window.addEventListener("orderPlaced", handleUpdate);
    window.addEventListener("fundsUpdated", handleUpdate);

    return () => {
      window.removeEventListener("orderPlaced", handleUpdate);
      window.removeEventListener("fundsUpdated", handleUpdate);
    };
  }, [fetchData]);

  const totalInvestment = holdings.reduce((acc, stock) => acc + (stock.avg || 0) * (stock.qty || 0), 0);
  const currentValue = holdings.reduce((acc, stock) => acc + (stock.price || 0) * (stock.qty || 0), 0);
  const totalPL = currentValue - totalInvestment;
  const plPercentage = totalInvestment > 0 ? (totalPL / totalInvestment) * 100 : 0;
  const isProfit = totalPL >= 0;

  const usedMargin = Math.max(0, 100000 - funds);

  return (
    <div style={{ maxWidth: "1100px" }}>
      {/* Header Banner */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "24px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h2 style={{ fontSize: "1.75rem", fontWeight: "700", color: "#0f172a", margin: "0 0 4px 0" }}>
            Hi, {userInfo.username}!
          </h2>
          <p style={{ margin: 0, fontSize: "0.875rem", color: "#64748b" }}>
            Welcome to your TradeX Trading Console & Portfolio Overview.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 12px",
              background: "#dcfce7",
              color: "#15803d",
              borderRadius: "20px",
              fontSize: "0.78rem",
              fontWeight: "600",
            }}
          >
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#16a34a" }}></span>
            Demo Account • Active
          </span>
          <Link to="/funds" style={{ textDecoration: "none" }}>
            <button className="btn btn-blue" style={{ padding: "6px 14px", fontSize: "0.8rem" }}>
              + Add Funds
            </button>
          </Link>
        </div>
      </div>

      {/* Main 4 Metric Cards */}
      <div className="stat-grid">
        <div className="stat-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
            <p className="label">Available Margin</p>
            <AccountBalanceWalletIcon style={{ color: "#387ed1", fontSize: "1.3rem" }} />
          </div>
          <h4 className="value" style={{ color: "#0f172a" }}>
            ₹{Number(funds).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h4>
          <p className="sub-metric">Opening: ₹{Number(funds + usedMargin).toLocaleString("en-IN", { maximumFractionDigits: 0 })}</p>
        </div>

        <div className="stat-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
            <p className="label">Used Margin</p>
            <PieChartIcon style={{ color: "#ff9800", fontSize: "1.3rem" }} />
          </div>
          <h4 className="value" style={{ color: usedMargin > 0 ? "#ea580c" : "#64748b" }}>
            ₹{Number(usedMargin).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h4>
          <p className="sub-metric">Exposure: 0.00</p>
        </div>

        <div className="stat-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
            <p className="label">Total Investment</p>
            <AccountBalanceWalletIcon style={{ color: "#64748b", fontSize: "1.3rem" }} />
          </div>
          <h4 className="value">
            ₹{Number(totalInvestment).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h4>
          <p className="sub-metric">In {holdings.length} Instruments</p>
        </div>

        <div className="stat-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
            <p className="label">Current Value</p>
            {isProfit ? (
              <TrendingUpIcon style={{ color: "#16a34a", fontSize: "1.3rem" }} />
            ) : (
              <TrendingDownIcon style={{ color: "#dc2626", fontSize: "1.3rem" }} />
            )}
          </div>
          <h4 className="value">
            ₹{Number(currentValue).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h4>
          <p className="sub-metric" style={{ color: isProfit ? "#16a34a" : "#dc2626", fontWeight: "600" }}>
            {isProfit ? "+" : ""}
            {totalPL.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({isProfit ? "+" : ""}{plPercentage.toFixed(2)}%)
          </p>
        </div>
      </div>

      {/* P&L Feature Section Card */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "8px",
          padding: "24px 28px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
          marginBottom: "24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "20px",
        }}
      >
        <div>
          <span style={{ fontSize: "0.75rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b" }}>
            Overall Portfolio Performance
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: "14px", marginTop: "4px" }}>
            <h3
              style={{
                fontSize: "2.4rem",
                fontWeight: "700",
                color: isProfit ? "#16a34a" : "#dc2626",
                margin: 0,
                letterSpacing: "-0.03em",
              }}
            >
              {isProfit ? "+" : ""}
              ₹{Number(Math.abs(totalPL)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
            <span
              style={{
                fontSize: "0.95rem",
                fontWeight: "700",
                padding: "4px 10px",
                borderRadius: "6px",
                background: isProfit ? "#dcfce7" : "#fee2e2",
                color: isProfit ? "#15803d" : "#b91c1c",
              }}
            >
              {isProfit ? "+" : ""}
              {plPercentage.toFixed(2)}%
            </span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "12px" }}>
          <Link to="/holdings" style={{ textDecoration: "none" }}>
            <button className="btn btn-blue" style={{ padding: "10px 20px" }}>
              View All Holdings ({holdings.length})
            </button>
          </Link>
          <Link to="/orders" style={{ textDecoration: "none" }}>
            <button className="btn btn-grey" style={{ padding: "10px 20px" }}>
              Orders History
            </button>
          </Link>
        </div>
      </div>

      {/* Helper Banner */}
      <div
        style={{
          background: "#eff6ff",
          border: "1px solid #bfdbfe",
          borderRadius: "8px",
          padding: "16px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem", color: "#1e40af" }}>
          💡 <strong>How to Trade:</strong> Hover any stock in the left Marketwatch and click{" "}
          <span style={{ background: "#387ed1", color: "#fff", padding: "1px 6px", borderRadius: "3px", fontWeight: "600" }}>B</span> to Buy or{" "}
          <span style={{ background: "#ff5722", color: "#fff", padding: "1px 6px", borderRadius: "3px", fontWeight: "600" }}>S</span> to Sell.
          Your holdings and available margin will update instantly.
        </p>
      </div>
    </div>
  );
};

export default Summary;
