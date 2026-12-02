import React, { useState, useContext } from "react";
import { KeyboardArrowDown, KeyboardArrowUp } from "@mui/icons-material";
import WatchListAction from "./WatchListAction";
import GeneralContext from "./GeneralContext";

function WacthListItem({
  stock,
  inWatchlist = true,
  onAddToWatchlist,
  onRemoveFromWatchlist,
}) {
  const [showWatchListActions, setShowWatchListActions] = useState(false);
  const generalContext = useContext(GeneralContext);
  const displaySymbol = stock.symbol || stock.name;
  const displayName = stock.name !== displaySymbol ? stock.name : "";
  const isSelected =
    generalContext.selectedChartSymbol === displaySymbol &&
    generalContext.isChartOpen;
  const isEod = stock.priceSource === "eod_snapshot";

  const handleItemClick = () => {
    generalContext.openChartWindow(displaySymbol, stock);
  };

  return (
    <li
      onMouseEnter={() => setShowWatchListActions(true)}
      onMouseLeave={() => setShowWatchListActions(false)}
      style={{
        background: isSelected ? "#eff6ff" : undefined,
        borderLeft: isSelected ? "3px solid #2563eb" : undefined,
      }}
    >
      <div
        className="item"
        onClick={handleItemClick}
        style={{ cursor: "pointer" }}
        title={`Click to view candlestick chart for ${displaySymbol}`}
      >
        <div style={{ maxWidth: "60%", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <p
              style={{
                fontWeight: "600",
                color: "#0f172a",
                margin: 0,
                fontSize: "0.875rem",
              }}
            >
              {displaySymbol}
            </p>
            {isEod && (
              <span
                title="EOD closing price from TejHQ market snapshot"
                style={{
                  fontSize: "0.62rem",
                  fontWeight: "700",
                  color: "#475569",
                  background: "#f1f5f9",
                  padding: "1px 4px",
                  borderRadius: "3px",
                  border: "1px solid #e2e8f0",
                }}
              >
                EOD
              </span>
            )}
          </div>
          {(displayName || stock.sector) && (
            <span
              style={{
                fontSize: "0.72rem",
                color: "#64748b",
                display: "block",
                marginTop: "2px",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {displayName}{" "}
              {stock.sector && stock.sector !== "NSE Equity"
                ? `• ${stock.sector}`
                : ""}
            </span>
          )}
        </div>
        <div className="item-info">
          <span
            className={`percent ${stock.isDown ? "down" : "up"}`}
            style={{ fontWeight: "600" }}
          >
            {stock.percent || "+0.00%"}
          </span>
          {stock.isDown ? (
            <KeyboardArrowDown className="down" style={{ fontSize: "1.1rem" }} />
          ) : (
            <KeyboardArrowUp className="up" style={{ fontSize: "1.1rem" }} />
          )}
          <span className="stock-price">
            ₹{Number(stock.price || 0).toFixed(2)}
          </span>
        </div>
      </div>
      {showWatchListActions && (
        <WatchListAction
          uid={displaySymbol}
          stock={stock}
          inWatchlist={inWatchlist}
          onAddToWatchlist={onAddToWatchlist}
          onRemoveFromWatchlist={onRemoveFromWatchlist}
        />
      )}
    </li>
  );
}

export default WacthListItem;
