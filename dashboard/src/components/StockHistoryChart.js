import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  createSeriesMarkers,
  CrosshairMode,
} from "lightweight-charts";
import RefreshIcon from "@mui/icons-material/Refresh";
import CloseIcon from "@mui/icons-material/Close";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import StorageIcon from "@mui/icons-material/Storage";
import CloudQueueIcon from "@mui/icons-material/CloudQueue";
import CandlestickChartIcon from "@mui/icons-material/CandlestickChart";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";

import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../constants/api";
import { watchlist } from "../data/data";

const StockHistoryChart = ({ symbol, stockData = null, onClose }) => {
  const { user } = useAuth();
  const [range, setRange] = useState("3M");
  const [historyData, setHistoryData] = useState([]);
  const [trades, setTrades] = useState([]);
  const [metadata, setMetadata] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Crosshair hover state
  const [hoveredCandle, setHoveredCandle] = useState(null);
  const [hoveredTrade, setHoveredTrade] = useState(null);
  const [showTradesList, setShowTradesList] = useState(false);

  // In-memory cache for loaded ranges to avoid re-fetching
  const rangeCacheRef = useRef({});

  // Container refs for TradingView chart
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const volumeSeriesRef = useRef(null);
  const markersPluginRef = useRef(null);

  const fallbackInfo = watchlist.find(
    (s) => s.symbol === symbol || s.name === symbol
  );
  const [resolvedStockInfo, setResolvedStockInfo] = useState(
    stockData || fallbackInfo || null
  );

  useEffect(() => {
    if (stockData) {
      setResolvedStockInfo(stockData);
      return;
    }
    if (fallbackInfo) {
      setResolvedStockInfo(fallbackInfo);
      return;
    }
    if (symbol) {
      axios
        .get(`${API_BASE_URL}/api/stocks/${encodeURIComponent(symbol)}`)
        .then((res) => {
          if (res.data) setResolvedStockInfo(res.data);
        })
        .catch(() => {});
    }
  }, [symbol, stockData, fallbackInfo]);

  const stockInfo = resolvedStockInfo;
  const displayTitle = stockInfo?.name || symbol;

  // 1. Fetch user trades for this stock
  const loadTrades = useCallback(async () => {
    if (!user || !symbol) return;
    try {
      const res = await axios.get(
        `${API_BASE_URL}/orders/index?symbol=${encodeURIComponent(symbol)}&status=EXECUTED`,
        {
          headers: {
            Authorization: user,
          },
        }
      );
      if (Array.isArray(res.data)) {
        // Exclude any pending or cancelled orders strictly
        const executedTrades = res.data.filter(
          (o) => !o.status || o.status.toUpperCase() === "EXECUTED"
        );
        setTrades(executedTrades);
      }
    } catch (err) {
      console.warn("Could not load user trades for stock:", err.message);
    }
  }, [user, symbol]);

  useEffect(() => {
    loadTrades();
  }, [loadTrades]);

  // 2. Fetch OHLCV data from backend (with caching)
  const loadData = useCallback(
    async (selectedRange, forceRefresh = false) => {
      if (!symbol) return;

      // Check client-side cache first if not refreshing
      if (!forceRefresh && rangeCacheRef.current[selectedRange]) {
        const cached = rangeCacheRef.current[selectedRange];
        setHistoryData(cached.data);
        setMetadata(cached.meta);
        setIsLoading(false);
        return;
      }

      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMsg("");

      try {
        const url = `${API_BASE_URL}/api/stocks/${encodeURIComponent(
          symbol
        )}/history?range=${selectedRange}${forceRefresh ? "&refresh=true" : ""}`;

        const res = await axios.get(url);
        if (res.data && Array.isArray(res.data.data)) {
          const records = res.data.data;
          const meta = {
            count: res.data.count,
            source: res.data.source,
            exchange: res.data.exchange || "NSE",
          };

          rangeCacheRef.current[selectedRange] = { data: records, meta };
          setHistoryData(records);
          setMetadata(meta);
        } else {
          setHistoryData([]);
        }
      } catch (err) {
        console.error("Error loading historical prices:", err);
        setErrorMsg(
          err.response?.data?.error ||
            err.message ||
            "Failed to load historical prices"
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [symbol]
  );

  useEffect(() => {
    loadData(range, false);
  }, [loadData, range]);

  // Keyboard close on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // 3. Initialize & update TradingView Lightweight Chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Create chart instance if not exists
    if (!chartRef.current) {
      const container = chartContainerRef.current;
      const chart = createChart(container, {
        width: container.clientWidth || 800,
        height: 420,
        layout: {
          background: { color: "#ffffff" },
          textColor: "#475569",
          fontSize: 12,
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        },
        grid: {
          vertLines: { color: "#f1f5f9" },
          horzLines: { color: "#f1f5f9" },
        },
        crosshair: {
          mode: CrosshairMode.Normal,
          vertLine: {
            color: "#94a3b8",
            width: 1,
            style: 3,
            labelBackgroundColor: "#0f172a",
          },
          horzLine: {
            color: "#94a3b8",
            width: 1,
            style: 3,
            labelBackgroundColor: "#0f172a",
          },
        },
        rightPriceScale: {
          borderColor: "#e2e8f0",
          scaleMargins: {
            top: 0.1,
            bottom: 0.25, // leaves space for volume histogram
          },
        },
        timeScale: {
          borderColor: "#e2e8f0",
          timeVisible: true,
          secondsVisible: false,
        },
        handleScroll: {
          mouseWheel: true,
          pressedMouseMove: true,
          horzTouchDrag: true,
          vertTouchDrag: true,
        },
        handleScale: {
          axisPressedMouseMove: true,
          mouseWheel: true,
          pinch: true,
        },
      });

      // Add Candlestick Series
      const candleSeries = chart.addSeries(CandlestickSeries, {
        upColor: "#10b981",
        downColor: "#ef4444",
        borderUpColor: "#10b981",
        borderDownColor: "#ef4444",
        wickUpColor: "#10b981",
        wickDownColor: "#ef4444",
      });

      // Add Volume Series (Histogram overlaid at bottom)
      const volumeSeries = chart.addSeries(HistogramSeries, {
        priceFormat: {
          type: "volume",
        },
        priceScaleId: "", // Overlay on main pane with margins
      });
      volumeSeries.priceScale().applyOptions({
        scaleMargins: {
          top: 0.8,
          bottom: 0,
        },
      });

      chartRef.current = chart;
      candleSeriesRef.current = candleSeries;
      volumeSeriesRef.current = volumeSeries;

      // Handle window resize
      const handleResize = () => {
        if (container && chart) {
          chart.applyOptions({ width: container.clientWidth });
        }
      };
      window.addEventListener("resize", handleResize);

      return () => {
        window.removeEventListener("resize", handleResize);
        if (chartRef.current) {
          chartRef.current.remove();
          chartRef.current = null;
          candleSeriesRef.current = null;
          volumeSeriesRef.current = null;
          markersPluginRef.current = null;
        }
      };
    }
  }, []);

  // 4. Update Chart Data & Markers whenever historyData or trades change
  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current || historyData.length === 0) {
      return;
    }

    // Map to TradingView Candlestick format
    // Requires sorting ascending by time and strictly unique dates
    const candleData = [];
    const volumeData = [];
    const availableDates = new Set();

    historyData.forEach((d) => {
      if (d.date && d.open != null && d.close != null) {
        candleData.push({
          time: d.date,
          open: Number(d.open),
          high: Number(d.high),
          low: Number(d.low),
          close: Number(d.close),
        });
        volumeData.push({
          time: d.date,
          value: Number(d.volume || 0),
          color:
            Number(d.close) >= Number(d.open)
              ? "rgba(16, 185, 129, 0.4)"
              : "rgba(239, 68, 68, 0.4)",
        });
        availableDates.add(d.date);
      }
    });

    candleSeriesRef.current.setData(candleData);
    volumeSeriesRef.current.setData(volumeData);

    // Build Buy/Sell Markers from executed trades
    const sortedCandleDates = candleData.map((c) => c.time).sort();
    const minDate = sortedCandleDates[0];
    const maxDate = sortedCandleDates[sortedCandleDates.length - 1];

    const markers = [];
    trades.forEach((trade) => {
      if (!trade.createdAt) return;

      // Convert execution ISO timestamp to YYYY-MM-DD
      const tradeDate = new Date(trade.createdAt).toISOString().split("T")[0];

      // Align trade marker with nearest available candle date
      let markerTime = tradeDate;
      if (!availableDates.has(tradeDate)) {
        if (tradeDate > maxDate) {
          markerTime = maxDate; // Clamped to latest trading session
        } else if (tradeDate < minDate) {
          markerTime = minDate;
        } else {
          // Find nearest existing date
          markerTime =
            sortedCandleDates.find((d) => d >= tradeDate) || maxDate;
        }
      }

      const isBuy = (trade.mode || "BUY").toUpperCase() === "BUY";
      markers.push({
        time: markerTime,
        position: isBuy ? "belowBar" : "aboveBar",
        color: isBuy ? "#16a34a" : "#dc2626",
        shape: isBuy ? "arrowUp" : "arrowDown",
        text: `${isBuy ? "BUY" : "SELL"} ${trade.qty} @ ₹${Number(trade.price).toFixed(2)}`,
        size: 2,
        id: trade._id || `${tradeDate}-${trade.mode}-${trade.qty}`,
      });
    });

    // TradingView requires markers to be sorted by time ascending
    markers.sort((a, b) => (a.time > b.time ? 1 : a.time < b.time ? -1 : 0));

    try {
      if (markersPluginRef.current) {
        markersPluginRef.current.setMarkers(markers);
      } else {
        markersPluginRef.current = createSeriesMarkers(
          candleSeriesRef.current,
          markers
        );
      }
    } catch (markerErr) {
      console.warn("Could not apply markers to chart:", markerErr);
    }

    // Fit content into view
    if (chartRef.current) {
      chartRef.current.timeScale().fitContent();
    }

    // Set default initial hovered candle to latest candle
    if (candleData.length > 0) {
      const latest = candleData[candleData.length - 1];
      const latestRaw = historyData[historyData.length - 1];
      setHoveredCandle({
        time: latest.time,
        open: latest.open,
        high: latest.high,
        low: latest.low,
        close: latest.close,
        volume: latestRaw?.volume || 0,
      });
    }

    // Subscribe to crosshair move for interactive tooltip
    const handleCrosshairMove = (param) => {
      if (!param.time || !param.seriesData) {
        return;
      }
      const data = param.seriesData.get(candleSeriesRef.current);
      if (data) {
        const rawItem = historyData.find((h) => h.date === param.time);
        setHoveredCandle({
          time: param.time,
          open: data.open,
          high: data.high,
          low: data.low,
          close: data.close,
          volume: rawItem?.volume || 0,
        });

        // Check if a user trade occurred on this date
        const matchingTrades = trades.filter((t) => {
          const tDate = new Date(t.createdAt).toISOString().split("T")[0];
          return tDate === param.time;
        });
        if (matchingTrades.length > 0) {
          setHoveredTrade(matchingTrades[0]);
        } else {
          setHoveredTrade(null);
        }
      }
    };

    if (chartRef.current) {
      chartRef.current.subscribeCrosshairMove(handleCrosshairMove);
    }

    return () => {
      if (chartRef.current) {
        chartRef.current.unsubscribeCrosshairMove(handleCrosshairMove);
      }
    };
  }, [historyData, trades]);

  // Compute summary stats
  const closes = historyData.map((d) => Number(d.close));
  const minClose = closes.length > 0 ? Math.min(...closes) : 0;
  const maxClose = closes.length > 0 ? Math.max(...closes) : 0;
  const firstClose = closes.length > 0 ? closes[0] : 0;
  const lastClose = closes.length > 0 ? closes[closes.length - 1] : 0;
  const priceDiff = lastClose - firstClose;
  const pctChange = firstClose > 0 ? (priceDiff / firstClose) * 100 : 0;
  const isPositive = priceDiff >= 0;

  const totalVolume = historyData.reduce(
    (acc, item) => acc + (item.volume || 0),
    0
  );

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(15, 23, 42, 0.7)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: "#ffffff",
          borderRadius: "16px",
          width: "920px",
          maxWidth: "96vw",
          maxHeight: "94vh",
          display: "flex",
          flexDirection: "column",
          boxShadow:
            "0 25px 50px -12px rgba(15, 23, 42, 0.4), 0 0 0 1px rgba(226, 232, 240, 0.9)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "16px 24px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "#ffffff",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "32px",
                  height: "32px",
                  borderRadius: "8px",
                  background: "#eff6ff",
                  color: "#2563eb",
                }}
              >
                <CandlestickChartIcon style={{ fontSize: "1.25rem" }} />
              </div>
              <h3
                style={{
                  margin: 0,
                  fontSize: "1.35rem",
                  fontWeight: "700",
                  color: "#0f172a",
                }}
              >
                {symbol}
              </h3>
              <span
                style={{
                  fontSize: "0.72rem",
                  fontWeight: "700",
                  color: "#475569",
                  background: "#f1f5f9",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  border: "1px solid #e2e8f0",
                }}
              >
                {metadata?.exchange || "NSE"}
              </span>

              {metadata?.source && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "0.72rem",
                    fontWeight: "600",
                    color:
                      metadata.source === "database_cache"
                        ? "#15803d"
                        : "#2563eb",
                    background:
                      metadata.source === "database_cache"
                        ? "#dcfce7"
                        : "#dbeafe",
                    padding: "2px 8px",
                    borderRadius: "12px",
                  }}
                  title={
                    metadata.source === "database_cache"
                      ? "Loaded from MongoDB cache"
                      : "Freshly fetched from TejHQ API"
                  }
                >
                  {metadata.source === "database_cache" ? (
                    <StorageIcon style={{ fontSize: "0.85rem" }} />
                  ) : (
                    <CloudQueueIcon style={{ fontSize: "0.85rem" }} />
                  )}
                  {metadata.source === "database_cache"
                    ? "Cached in DB"
                    : "TejHQ API"}
                </span>
              )}

              {trades.length > 0 && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "0.72rem",
                    fontWeight: "700",
                    color: "#9333ea",
                    background: "#f3e8ff",
                    padding: "2px 8px",
                    borderRadius: "12px",
                  }}
                  title={`${trades.length} executed trade(s) marked on chart`}
                >
                  <ShoppingBagIcon style={{ fontSize: "0.85rem" }} />
                  {trades.length} Executed Trade{trades.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
            <p
              style={{
                margin: "4px 0 0 0",
                fontSize: "0.85rem",
                color: "#64748b",
              }}
            >
              {displayTitle}{" "}
              {stockInfo?.sector ? `• ${stockInfo.sector}` : ""}
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              onClick={() => loadData(range, true)}
              disabled={isLoading || isRefreshing}
              title="Re-fetch fresh historical candles from TejHQ API"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                background: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                fontSize: "0.8rem",
                fontWeight: "600",
                color: "#1e293b",
                cursor: "pointer",
                fontFamily: "inherit",
                transition: "all 0.15s ease",
              }}
            >
              <RefreshIcon
                style={{
                  fontSize: "1rem",
                  transform: isRefreshing ? "rotate(180deg)" : "none",
                  transition: "transform 0.5s ease",
                }}
              />
              {isRefreshing ? "Refreshing..." : "Sync TejHQ"}
            </button>

            <button
              onClick={onClose}
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: "#64748b",
                padding: "4px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "6px",
              }}
              title="Close (Esc)"
            >
              <CloseIcon style={{ fontSize: "1.4rem" }} />
            </button>
          </div>
        </div>

        {/* Price & Summary Stat Ribbon */}
        <div
          style={{
            padding: "14px 24px",
            background: "#f8fafc",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "16px",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
              <span
                style={{
                  fontSize: "1.75rem",
                  fontWeight: "700",
                  color: "#0f172a",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                ₹
                {lastClose.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  fontSize: "0.85rem",
                  fontWeight: "700",
                  color: isPositive ? "#16a34a" : "#dc2626",
                }}
              >
                {isPositive ? (
                  <TrendingUpIcon style={{ fontSize: "1.1rem" }} />
                ) : (
                  <TrendingDownIcon style={{ fontSize: "1.1rem" }} />
                )}
                {isPositive ? "+" : ""}
                {priceDiff.toFixed(2)} ({isPositive ? "+" : ""}
                {pctChange.toFixed(2)}%)
              </span>
            </div>
            <p
              style={{
                margin: "2px 0 0 0",
                fontSize: "0.75rem",
                color: "#64748b",
              }}
            >
              Latest Close ({historyData[historyData.length - 1]?.date || "N/A"})
            </p>
          </div>

          <div style={{ display: "flex", gap: "24px" }}>
            <div>
              <p
                style={{
                  margin: 0,
                  fontSize: "0.72rem",
                  fontWeight: "600",
                  textTransform: "uppercase",
                  color: "#64748b",
                }}
              >
                Period High
              </p>
              <p
                style={{
                  margin: "2px 0 0 0",
                  fontSize: "0.95rem",
                  fontWeight: "700",
                  color: "#0f172a",
                }}
              >
                ₹{maxClose.toFixed(2)}
              </p>
            </div>
            <div>
              <p
                style={{
                  margin: 0,
                  fontSize: "0.72rem",
                  fontWeight: "600",
                  textTransform: "uppercase",
                  color: "#64748b",
                }}
              >
                Period Low
              </p>
              <p
                style={{
                  margin: "2px 0 0 0",
                  fontSize: "0.95rem",
                  fontWeight: "700",
                  color: "#0f172a",
                }}
              >
                ₹{minClose.toFixed(2)}
              </p>
            </div>
            <div>
              <p
                style={{
                  margin: 0,
                  fontSize: "0.72rem",
                  fontWeight: "600",
                  textTransform: "uppercase",
                  color: "#64748b",
                }}
              >
                Total Volume
              </p>
              <p
                style={{
                  margin: "2px 0 0 0",
                  fontSize: "0.95rem",
                  fontWeight: "700",
                  color: "#0f172a",
                }}
              >
                {totalVolume > 1000000
                  ? `${(totalVolume / 1000000).toFixed(2)}M`
                  : totalVolume.toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          {/* Range Selector Buttons (1D, 1W, 1M, 3M, 6M, ALL) */}
          <div
            style={{
              display: "flex",
              background: "#e2e8f0",
              padding: "3px",
              borderRadius: "6px",
              gap: "2px",
            }}
          >
            {["1D", "1W", "1M", "3M", "6M", "ALL"].map((btnRange) => (
              <button
                key={btnRange}
                onClick={() => setRange(btnRange)}
                disabled={isLoading}
                style={{
                  padding: "5px 12px",
                  borderRadius: "4px",
                  border: "none",
                  background: range === btnRange ? "#ffffff" : "transparent",
                  color: range === btnRange ? "#0f172a" : "#64748b",
                  fontWeight: range === btnRange ? "700" : "600",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                  boxShadow:
                    range === btnRange
                      ? "0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)"
                      : "none",
                  transition: "all 0.15s ease",
                  fontFamily: "inherit",
                }}
              >
                {btnRange}
              </button>
            ))}
          </div>
        </div>

        {/* Crosshair Bar & Active Candle Details (Kite Style) */}
        <div
          style={{
            padding: "8px 24px",
            background: "#ffffff",
            borderBottom: "1px solid #f1f5f9",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "0.8rem",
            color: "#64748b",
            minHeight: "36px",
          }}
        >
          {hoveredCandle ? (
            <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
              <span>
                Date: <strong style={{ color: "#0f172a" }}>{hoveredCandle.time}</strong>
              </span>
              <span>
                O: <strong style={{ color: "#0f172a" }}>₹{Number(hoveredCandle.open).toFixed(2)}</strong>
              </span>
              <span>
                H: <strong style={{ color: "#0f172a" }}>₹{Number(hoveredCandle.high).toFixed(2)}</strong>
              </span>
              <span>
                L: <strong style={{ color: "#0f172a" }}>₹{Number(hoveredCandle.low).toFixed(2)}</strong>
              </span>
              <span>
                C:{" "}
                <strong
                  style={{
                    color:
                      hoveredCandle.close >= hoveredCandle.open
                        ? "#16a34a"
                        : "#dc2626",
                  }}
                >
                  ₹{Number(hoveredCandle.close).toFixed(2)}
                </strong>
              </span>
              {hoveredCandle.volume ? (
                <span>
                  Vol:{" "}
                  <strong style={{ color: "#0f172a" }}>
                    {hoveredCandle.volume.toLocaleString("en-IN")}
                  </strong>
                </span>
              ) : null}
            </div>
          ) : (
            <span>Hover over candles to view OHLCV details</span>
          )}

          {/* Interactive Trade Notification on hover */}
          {hoveredTrade && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "3px 10px",
                borderRadius: "6px",
                background:
                  (hoveredTrade.mode || "BUY").toUpperCase() === "BUY"
                    ? "#dcfce7"
                    : "#fee2e2",
                color:
                  (hoveredTrade.mode || "BUY").toUpperCase() === "BUY"
                    ? "#15803d"
                    : "#b91c1c",
                fontWeight: "700",
                fontSize: "0.75rem",
              }}
            >
              <span>🏷️</span>
              <span>
                Trade: {(hoveredTrade.mode || "BUY").toUpperCase()}{" "}
                {hoveredTrade.qty} @ ₹{Number(hoveredTrade.price).toFixed(2)}
              </span>
              <span style={{ fontWeight: "400", opacity: 0.85 }}>
                ({new Date(hoveredTrade.createdAt).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })})
              </span>
            </div>
          )}
        </div>

        {/* Chart Canvas Area */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "420px",
            background: "#ffffff",
          }}
        >
          {isLoading && (
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: "rgba(255, 255, 255, 0.8)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 10,
                gap: "10px",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  border: "3px solid #e2e8f0",
                  borderTopColor: "#2563eb",
                  borderRadius: "50%",
                  animation: "spin 0.8s linear infinite",
                }}
              />
              <p
                style={{
                  margin: 0,
                  fontSize: "0.85rem",
                  fontWeight: "600",
                  color: "#64748b",
                }}
              >
                Loading {range} candlestick candles...
              </p>
              <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
            </div>
          )}

          {errorMsg && !isLoading && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                textAlign: "center",
                padding: "20px",
                zIndex: 10,
              }}
            >
              <p
                style={{
                  color: "#dc2626",
                  fontWeight: "600",
                  fontSize: "0.95rem",
                  margin: "0 0 12px 0",
                }}
              >
                {errorMsg}
              </p>
              <button
                onClick={() => loadData(range, true)}
                style={{
                  padding: "6px 16px",
                  background: "#2563eb",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  fontWeight: "600",
                  fontSize: "0.8rem",
                  cursor: "pointer",
                }}
              >
                Retry
              </button>
            </div>
          )}

          {!errorMsg && !isLoading && historyData.length === 0 && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                textAlign: "center",
                padding: "24px",
                zIndex: 10,
                background: "rgba(255, 255, 255, 0.94)",
                borderRadius: "10px",
              }}
            >
              <p
                style={{
                  color: "#475569",
                  fontWeight: "600",
                  fontSize: "0.95rem",
                  margin: "0 0 6px 0",
                }}
              >
                No historical OHLCV data found for {symbol}
              </p>
              <p style={{ color: "#94a3b8", fontSize: "0.8rem", margin: "0 0 14px 0" }}>
                This symbol may be newly listed, suspended, or unsupported on TejHQ&apos;s historical feed.
              </p>
              <button
                onClick={() => loadData(range, true)}
                style={{
                  padding: "6px 16px",
                  background: "#2563eb",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  fontWeight: "600",
                  fontSize: "0.8rem",
                  cursor: "pointer",
                }}
              >
                Retry Sync
              </button>
            </div>
          )}

          <div
            ref={chartContainerRef}
            style={{
              width: "100%",
              height: "100%",
            }}
          />
        </div>

        {/* Bottom Legend & Trades Drawer Toggle */}
        <div
          style={{
            padding: "10px 24px",
            background: "#ffffff",
            borderTop: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "0.75rem",
            color: "#64748b",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "10px", height: "10px", background: "#10b981", borderRadius: "2px" }} />
              Bullish (Close ≥ Open)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "10px", height: "10px", background: "#ef4444", borderRadius: "2px" }} />
              Bearish (Close &lt; Open)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ color: "#16a34a", fontWeight: "900" }}>▲</span> BUY Marker
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ color: "#dc2626", fontWeight: "900" }}>▼</span> SELL Marker
            </span>
            <span style={{ color: "#94a3b8" }}>• Drag / Wheel to Zoom & Scroll</span>
          </div>

          {trades.length > 0 && (
            <button
              onClick={() => setShowTradesList(!showTradesList)}
              style={{
                background: "transparent",
                border: "none",
                color: "#2563eb",
                fontWeight: "600",
                fontSize: "0.75rem",
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              {showTradesList ? "Hide My Trades ▲" : `View My Trades (${trades.length}) ▼`}
            </button>
          )}
        </div>

        {/* Expandable My Trades Drawer */}
        {showTradesList && trades.length > 0 && (
          <div
            style={{
              maxHeight: "140px",
              overflowY: "auto",
              background: "#f8fafc",
              borderTop: "1px solid #e2e8f0",
              padding: "10px 24px",
            }}
          >
            <table style={{ width: "100%", fontSize: "0.75rem", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ color: "#64748b", textAlign: "left", borderBottom: "1px solid #e2e8f0" }}>
                  <th style={{ padding: "4px 8px" }}>Execution Date & Time</th>
                  <th style={{ padding: "4px 8px" }}>Action</th>
                  <th style={{ padding: "4px 8px" }}>Quantity</th>
                  <th style={{ padding: "4px 8px" }}>Execution Price</th>
                  <th style={{ padding: "4px 8px" }}>Total Value</th>
                  <th style={{ padding: "4px 8px" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((t, idx) => {
                  const isBuy = (t.mode || "BUY").toUpperCase() === "BUY";
                  return (
                    <tr
                      key={t._id || idx}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        color: "#0f172a",
                      }}
                    >
                      <td style={{ padding: "6px 8px" }}>
                        {new Date(t.createdAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </td>
                      <td style={{ padding: "6px 8px" }}>
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: "4px",
                            fontWeight: "700",
                            fontSize: "0.7rem",
                            background: isBuy ? "#dbeafe" : "#fee2e2",
                            color: isBuy ? "#1d4ed8" : "#b91c1c",
                          }}
                        >
                          {t.mode}
                        </span>
                      </td>
                      <td style={{ padding: "6px 8px", fontWeight: "600" }}>{t.qty}</td>
                      <td style={{ padding: "6px 8px" }}>₹{Number(t.price).toFixed(2)}</td>
                      <td style={{ padding: "6px 8px", fontWeight: "600" }}>
                        ₹{(Number(t.qty || 0) * Number(t.price || 0)).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                      <td style={{ padding: "6px 8px" }}>
                        <span
                          style={{
                            color: "#15803d",
                            fontWeight: "700",
                            fontSize: "0.7rem",
                          }}
                        >
                          ● {t.status || "EXECUTED"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default StockHistoryChart;
