import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const getUserInfo = (token) => {
  if (!token) return { username: "Trader", email: "" };
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return {
      username: payload.username || payload.email?.split("@")[0] || "Trader",
      email: payload.email || "",
    };
  } catch {
    return { username: "Trader", email: "" };
  }
};

const Menu = () => {
  const [isProfileDropdownOpen, SetIsProfileDropdownOpen] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();
  const userInfo = getUserInfo(user);
  const initials = (userInfo.username.slice(0, 2) || "ZU").toUpperCase();

  const handleProfileClick = () => {
    SetIsProfileDropdownOpen(!isProfileDropdownOpen);
  };

  const getMenuClass = (path) => (location.pathname === path ? "menu selected" : "menu");

  return (
    <div className="menu-container" style={{ position: "relative" }}>
      <Link to="/" style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none" }}>
        <img src="tradex-icon.svg" alt="TradeX Logo" style={{ width: "34px", height: "34px" }} />
        <span style={{ fontSize: "1.15rem", fontWeight: "800", letterSpacing: "-0.03em", color: "#0f172a" }}>
          Trade<span style={{ color: "#2563eb" }}>X</span>
        </span>
      </Link>
      <div className="menus">
        <ul>
          <li>
            <Link style={{ textDecoration: "none" }} to="/">
              <p className={getMenuClass("/")}>Dashboard</p>
            </Link>
          </li>
          <li>
            <Link style={{ textDecoration: "none" }} to="/orders">
              <p className={getMenuClass("/orders")}>Orders</p>
            </Link>
          </li>
          <li>
            <Link style={{ textDecoration: "none" }} to="/holdings">
              <p className={getMenuClass("/holdings")}>Holdings</p>
            </Link>
          </li>
          <li>
            <Link style={{ textDecoration: "none" }} to="/positions">
              <p className={getMenuClass("/positions")}>Positions</p>
            </Link>
          </li>
          <li>
            <Link style={{ textDecoration: "none" }} to="/funds">
              <p className={getMenuClass("/funds")}>Funds</p>
            </Link>
          </li>
          <li>
            <Link style={{ textDecoration: "none" }} to="/apps">
              <p className={getMenuClass("/apps")}>Apps</p>
            </Link>
          </li>
        </ul>
        <hr />
        <div className="profile" onClick={handleProfileClick} title="Account & Profile">
          <div className="avatar">{initials}</div>
          <p className="username">{userInfo.username}</p>
        </div>
      </div>
      {isProfileDropdownOpen && (
        <div
          className="profile-dropdown"
          style={{
            position: "absolute",
            top: "55px",
            right: "24px",
            background: "#ffffff",
            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
            borderRadius: "10px",
            padding: "16px 20px",
            zIndex: 1000,
            minWidth: "220px",
            border: "1px solid #e2e8f0",
          }}
        >
          <div style={{ marginBottom: "14px", borderBottom: "1px solid #f1f5f9", paddingBottom: "10px" }}>
            <p style={{ margin: 0, fontWeight: "700", fontSize: "0.95rem", color: "#0f172a" }}>{userInfo.username}</p>
            <p style={{ margin: "4px 0 0 0", fontSize: "0.78rem", color: "#64748b" }}>{userInfo.email}</p>
          </div>
          <button
            onClick={logout}
            style={{
              width: "100%",
              padding: "9px 14px",
              background: "#ff5722",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "600",
              fontSize: "0.85rem",
              fontFamily: "inherit",
              boxShadow: "0 1px 2px rgba(255, 87, 34, 0.3)",
            }}
          >
            Log Out
          </button>
        </div>
      )}
    </div>
  );
};

export default Menu;
