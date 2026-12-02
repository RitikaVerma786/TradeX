import {
  AddOutlined,
  BarChartOutlined,
  DeleteOutline,
} from "@mui/icons-material";
import { Grow, Tooltip } from "@mui/material";
import React, { useContext } from "react";

import GeneralContext from "./GeneralContext";

function WatchListAction({
  uid,
  stock = null,
  inWatchlist = true,
  onAddToWatchlist,
  onRemoveFromWatchlist,
}) {
  const generalContext = useContext(GeneralContext);

  const handleBuyClick = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    generalContext.openBuyWindow(uid, "BUY", stock);
  };

  const handleSellClick = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    generalContext.openBuyWindow(uid, "SELL", stock);
  };

  const handleChartClick = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    generalContext.openChartWindow(uid, stock);
  };

  const handleWatchlistToggle = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (inWatchlist) {
      if (onRemoveFromWatchlist) onRemoveFromWatchlist(uid);
    } else {
      if (onAddToWatchlist) onAddToWatchlist(uid);
    }
  };

  return (
    <span className="actions">
      <span>
        <Tooltip title="Buy (B)" placement="top" arrow TransitionComponent={Grow}>
          <button className="buy" onClick={handleBuyClick}>
            Buy
          </button>
        </Tooltip>
      </span>
      <span>
        <Tooltip title="Sell (S)" placement="top" arrow TransitionComponent={Grow}>
          <button className="sell" onClick={handleSellClick}>
            Sell
          </button>
        </Tooltip>
      </span>
      <span>
        <Tooltip
          title="Candlestick Chart (A)"
          placement="top"
          arrow
          TransitionComponent={Grow}
        >
          <button
            className="action"
            onClick={handleChartClick}
            title="View Historical Candlestick Chart"
          >
            <BarChartOutlined className="icon" />
          </button>
        </Tooltip>
      </span>
      <span>
        <Tooltip
          title={inWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
          placement="top"
          arrow
          TransitionComponent={Grow}
        >
          <button
            className="action"
            onClick={handleWatchlistToggle}
            style={{
              color: inWatchlist ? "#dc2626" : "#16a34a",
            }}
          >
            {inWatchlist ? (
              <DeleteOutline className="icon" />
            ) : (
              <AddOutlined className="icon" />
            )}
          </button>
        </Tooltip>
      </span>
    </span>
  );
}

export default WatchListAction;
