import React from "react";

const appsList = [
  {
    name: "Smallcase",
    category: "Thematic Investing",
    tagline: "Thematic baskets of stocks and ETFs",
    description: "Invest in diversified ideas and model portfolios managed by SEBI registered professionals.",
    badgeColor: "#2563eb",
    linkText: "Explore Smallcases",
  },
  {
    name: "Streak",
    category: "Algo & Quant",
    tagline: "Systematic trading without coding",
    description: "Create, backtest, and deploy algorithmic trading strategies on technical indicators in minutes.",
    badgeColor: "#16a34a",
    linkText: "Launch Streak",
  },
  {
    name: "Sensibull",
    category: "Options Trading",
    tagline: "India's largest options trading platform",
    description: "Analyze option chains, build directional strategies, calculate P&L Greeks, and manage risk seamlessly.",
    badgeColor: "#dc2626",
    linkText: "Open Sensibull",
  },
  {
    name: "Quicko",
    category: "Tax & Compliance",
    tagline: "Tax planning and filing for traders",
    description: "Import your trading P&L and capital gains directly from TradeX to prepare and file your income tax return.",
    badgeColor: "#9333ea",
    linkText: "File Taxes",
  },
  {
    name: "Tijori",
    category: "Fundamental Research",
    tagline: "Comprehensive financial data & insights",
    description: "Access sector-wise revenue breakdowns, supply chain maps, raw material trackers, and operational metrics.",
    badgeColor: "#ea580c",
    linkText: "Explore Tijori",
  },
];

const Apps = () => {
  return (
    <div style={{ maxWidth: "1100px" }}>
      <div style={{ marginBottom: "24px" }}>
        <h3 className="title" style={{ margin: 0 }}>
          Apps & Partner Integrations
        </h3>
        <p style={{ margin: "4px 0 0 0", fontSize: "0.85rem", color: "#64748b" }}>
          Explore our curated ecosystem of cutting-edge trading tools, research platforms, and investment products.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gap: "20px",
        }}
      >
        {appsList.map((app, index) => (
          <div
            key={index}
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
            }}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h4 style={{ margin: 0, fontSize: "1.15rem", fontWeight: "700", color: "#0f172a" }}>{app.name}</h4>
                <span
                  style={{
                    fontSize: "0.72rem",
                    padding: "3px 10px",
                    borderRadius: "12px",
                    color: "#ffffff",
                    background: app.badgeColor,
                    fontWeight: "600",
                    letterSpacing: "0.03em",
                  }}
                >
                  {app.category}
                </span>
              </div>
              <h5 style={{ margin: "0 0 8px 0", fontSize: "0.85rem", color: "#334155", fontWeight: "600" }}>
                {app.tagline}
              </h5>
              <p style={{ margin: 0, fontSize: "0.8rem", color: "#64748b", lineHeight: "1.5" }}>
                {app.description}
              </p>
            </div>
            <button
              onClick={() => alert(`Connecting to ${app.name} integration...`)}
              style={{
                marginTop: "20px",
                padding: "10px 16px",
                background: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                color: "#1e293b",
                fontWeight: "600",
                fontSize: "0.82rem",
                cursor: "pointer",
                textAlign: "center",
                fontFamily: "inherit",
                transition: "background 0.15s ease",
              }}
            >
              {app.linkText} →
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Apps;
