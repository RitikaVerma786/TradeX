import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import SyncIcon from "@mui/icons-material/Sync";
import { watchlist as fallbackWatchlist } from "../data/data";
import { API_BASE_URL } from "../constants/api";
import { useAuth } from "../hooks/useAuth";
import WacthListItem from "./WatchListItem";
import { DoughnutChart } from "./DoughnutChart";

const WatchList = () => {
  const { user } = useAuth();
  const [watchlistStocks, setWatchlistStocks] = useState(fallbackWatchlist);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("watchlist"); // "watchlist" | "browse"

  // Paginated search / browse results
  const [catalogueResults, setCatalogueResults] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1,
    hasMore: false,
  });
  const [isSearching, setIsSearching] = useState(false);

  // Sync status
  const [totalCatalogueCount, setTotalCatalogueCount] = useState(30);
  const [lastSyncedLabel, setLastSyncedLabel] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  // Load user's saved watchlist
  const loadWatchlist = useCallback(() => {
    if (!user) {
      axios
        .get(`${API_BASE_URL}/stocks`)
        .then((res) => {
          if (Array.isArray(res.data) && res.data.length > 0) {
            setWatchlistStocks(res.data);
          }
        })
        .catch(() => {});
      return;
    }

    axios
      .get(`${API_BASE_URL}/user/watchlist`, {
        headers: { Authorization: user },
      })
      .then((res) => {
        if (res.data && Array.isArray(res.data.watchlist)) {
          setWatchlistStocks(res.data.watchlist);
        }
      })
      .catch((err) => {
        console.warn("Could not fetch user watchlist, using fallback:", err.message);
      });
  }, [user]);

  // Fetch total catalogue count & last synced date
  const loadCatalogueStats = useCallback(() => {
    axios
      .get(`${API_BASE_URL}/api/stocks?page=1&limit=1`)
      .then((res) => {
        if (res.data?.pagination?.total !== undefined) {
          setTotalCatalogueCount(res.data.pagination.total);
        }
        if (res.data?.snapshotDate) {
          setLastSyncedLabel(res.data.snapshotDate);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadWatchlist();
    loadCatalogueStats();
  }, [loadWatchlist, loadCatalogueStats]);

  // Fetch paginated search or browse results
  const fetchCataloguePage = useCallback(
    async (query, pageNum, append = false) => {
      setIsSearching(true);
      try {
        const cleanQ = (query || "").trim();
        const endpoint = cleanQ
          ? `${API_BASE_URL}/api/stocks/search?q=${encodeURIComponent(
              cleanQ
            )}&page=${pageNum}&limit=20`
          : `${API_BASE_URL}/api/stocks?page=${pageNum}&limit=20`;

        const res = await axios.get(endpoint);
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        const pag = res.data?.pagination || {
          total: rows.length,
          totalPages: 1,
          hasMore: false,
        };

        setCatalogueResults((prev) => (append ? [...prev, ...rows] : rows));
        setPagination(pag);
        setPage(pageNum);
      } catch (err) {
        console.error("Error querying NSE stock catalogue:", err.message);
      } finally {
        setIsSearching(false);
      }
    },
    []
  );

  // Debounced search effect
  useEffect(() => {
    const cleanQ = searchTerm.trim();
    if (!cleanQ && viewMode !== "browse") {
      setCatalogueResults([]);
      return;
    }

    const timer = setTimeout(() => {
      fetchCataloguePage(cleanQ, 1, false);
    }, cleanQ ? 280 : 0);

    return () => clearTimeout(timer);
  }, [searchTerm, viewMode, fetchCataloguePage]);

  const handleLoadMore = () => {
    if (isSearching || !pagination.hasMore) return;
    fetchCataloguePage(searchTerm.trim(), page + 1, true);
  };

  const handleAddToWatchlist = async (symbol) => {
    const cleanSym = (symbol || "").toUpperCase();
    if (!user) return;
    try {
      const res = await axios.post(
        `${API_BASE_URL}/user/watchlist`,
        { symbol: cleanSym },
        { headers: { Authorization: user } }
      );
      if (res.data?.stock) {
        setWatchlistStocks((prev) => {
          if (prev.some((s) => (s.symbol || "").toUpperCase() === cleanSym)) {
            return prev;
          }
          return [res.data.stock, ...prev];
        });
        setStatusMessage(`${cleanSym} added to Watchlist`);
        setTimeout(() => setStatusMessage(""), 2500);
      }
    } catch (err) {
      console.error("Failed to add to watchlist:", err.message);
    }
  };

  const handleRemoveFromWatchlist = async (symbol) => {
    const cleanSym = (symbol || "").toUpperCase();
    if (!user) return;
    try {
      await axios.delete(
        `${API_BASE_URL}/user/watchlist/${encodeURIComponent(cleanSym)}`,
        { headers: { Authorization: user } }
      );
      setWatchlistStocks((prev) =>
        prev.filter((s) => (s.symbol || "").toUpperCase() !== cleanSym)
      );
      setStatusMessage(`${cleanSym} removed from Watchlist`);
      setTimeout(() => setStatusMessage(""), 2500);
    } catch (err) {
      console.error("Failed to remove from watchlist:", err.message);
    }
  };

  const handleSyncCatalogue = async () => {
    if (!user || isSyncing) return;
    setIsSyncing(true);
    setStatusMessage("Syncing NSE catalogue from TejHQ...");
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/stocks/sync`,
        {},
        { headers: { Authorization: user } }
      );
      if (res.data?.totalInDb) {
        setTotalCatalogueCount(res.data.totalInDb);
      }
      if (res.data?.snapshotDate) {
        setLastSyncedLabel(res.data.snapshotDate);
      }
      setStatusMessage(
        `Synced ${res.data?.totalInDb || ""} NSE stocks (${res.data?.snapshotDate || "latest"})`
      );
      if (searchTerm.trim() || viewMode === "browse") {
        fetchCataloguePage(searchTerm.trim(), 1, false);
      }
      setTimeout(() => setStatusMessage(""), 4000);
    } catch (err) {
      setStatusMessage(err.response?.data?.error || "Sync failed");
      setTimeout(() => setStatusMessage(""), 4000);
    } finally {
      setIsSyncing(false);
    }
  };

  const watchlistSymbolSet = new Set(
    watchlistStocks.map((s) => (s.symbol || s.name || "").toUpperCase())
  );

  const isCatalogueView = searchTerm.trim().length > 0 || viewMode === "browse";
  const displayedStocks = isCatalogueView ? catalogueResults : watchlistStocks;

  // Top 8 stocks for Doughnut chart
  const topStocks = watchlistStocks.slice(0, 8);
  const labels = topStocks.map((stock) => stock.symbol || stock.name);
  const data = {
    labels,
    datasets: [
      {
        label: "Price",
        data: topStocks.map((stock) => stock.price || 0),
        backgroundColor: [
          "#387ed1",
          "#4caf50",
          "#ff9800",
          "#e91e63",
          "#9c27b0",
          "#00bcd4",
          "#ff5722",
          "#607d8b",
        ],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="watchlist-container">
      <div className="search-container">
        <SearchIcon
          style={{ color: "#94a3b8", fontSize: "1.2rem", marginRight: "8px" }}
        />
        <input
          type="text"
          name="search"
          id="search"
          placeholder={`Search ${totalCatalogueCount.toLocaleString("en-IN")} NSE stocks (infy, hal, tata)`}
          className="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm("")}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: "#64748b",
              padding: "2px 4px",
              display: "flex",
              alignItems: "center",
              marginRight: "4px",
            }}
            title="Clear search"
          >
            <CloseIcon style={{ fontSize: "1rem" }} />
          </button>
        )}
        <span className="counts">
          {isCatalogueView
            ? `${displayedStocks.length} / ${pagination.total}`
            : `${watchlistStocks.length}`}
        </span>
      </div>

      {statusMessage && (
        <div
          style={{
            padding: "6px 14px",
            background: "#eff6ff",
            borderBottom: "1px solid #bfdbfe",
            color: "#1d4ed8",
            fontSize: "0.75rem",
            fontWeight: "600",
          }}
        >
          {statusMessage}
        </div>
      )}

      <ul className="list" style={{ flex: 1 }}>
        {isSearching && displayedStocks.length === 0 ? (
          <li
            style={{
              padding: "24px 16px",
              color: "#64748b",
              textAlign: "center",
              fontSize: "0.85rem",
              listStyle: "none",
            }}
          >
            Searching NSE catalogue...
          </li>
        ) : displayedStocks.length > 0 ? (
          <>
            {displayedStocks.map((stock, index) => {
              const sym = (stock.symbol || stock.name || "").toUpperCase();
              return (
                <WacthListItem
                  stock={stock}
                  key={stock._id || sym || index}
                  inWatchlist={watchlistSymbolSet.has(sym)}
                  onAddToWatchlist={handleAddToWatchlist}
                  onRemoveFromWatchlist={handleRemoveFromWatchlist}
                />
              );
            })}
            {isCatalogueView && pagination.hasMore && (
              <li
                style={{
                  padding: "12px 16px",
                  textAlign: "center",
                  listStyle: "none",
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <button
                  onClick={handleLoadMore}
                  disabled={isSearching}
                  style={{
                    padding: "6px 14px",
                    background: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    fontSize: "0.78rem",
                    fontWeight: "600",
                    color: "#2563eb",
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {isSearching
                    ? "Loading..."
                    : `Load More (${pagination.total - displayedStocks.length} more)`}
                </button>
              </li>
            )}
          </>
        ) : (
          <li
            style={{
              padding: "24px 16px",
              color: "#94a3b8",
              textAlign: "center",
              fontSize: "0.85rem",
              listStyle: "none",
            }}
          >
            {searchTerm
              ? `No NSE stocks found matching "${searchTerm}"`
              : "Your Market Watch is empty. Search above to add NSE stocks."}
          </li>
        )}
      </ul>

      {!isCatalogueView && topStocks.length > 0 && (
        <div
          style={{
            padding: "14px 20px",
            borderTop: "1px solid #e2e8f0",
            background: "#ffffff",
          }}
        >
          <p
            style={{
              margin: "0 0 10px 0",
              fontSize: "0.75rem",
              fontWeight: "700",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "#64748b",
            }}
          >
            Market Allocation (Top 8)
          </p>
          <DoughnutChart data={data} />
        </div>
      )}

      <div
        className="watchlist-number"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <button
            onClick={() => {
              setSearchTerm("");
              setViewMode("watchlist");
            }}
            style={{
              padding: "4px 10px",
              borderRadius: "4px",
              border: "1px solid",
              borderColor:
                viewMode === "watchlist" && !searchTerm ? "#2563eb" : "#e2e8f0",
              background:
                viewMode === "watchlist" && !searchTerm ? "#eff6ff" : "#ffffff",
              color:
                viewMode === "watchlist" && !searchTerm ? "#2563eb" : "#64748b",
              fontSize: "0.73rem",
              fontWeight: "700",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Watchlist ({watchlistStocks.length})
          </button>
          <button
            onClick={() => {
              setSearchTerm("");
              setViewMode(viewMode === "browse" ? "watchlist" : "browse");
            }}
            style={{
              padding: "4px 10px",
              borderRadius: "4px",
              border: "1px solid",
              borderColor: viewMode === "browse" ? "#2563eb" : "#e2e8f0",
              background: viewMode === "browse" ? "#eff6ff" : "#ffffff",
              color: viewMode === "browse" ? "#2563eb" : "#64748b",
              fontSize: "0.73rem",
              fontWeight: "700",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            All NSE ({totalCatalogueCount.toLocaleString("en-IN")})
          </button>
        </div>

        <button
          onClick={handleSyncCatalogue}
          disabled={isSyncing || !user}
          title={
            lastSyncedLabel
              ? `Last synced snapshot: ${lastSyncedLabel}. Click to sync latest NSE catalogue from TejHQ.`
              : "Sync full NSE stock catalogue from TejHQ"
          }
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            padding: "4px 8px",
            borderRadius: "4px",
            border: "1px solid #cbd5e1",
            background: "#f8fafc",
            color: "#334155",
            fontSize: "0.72rem",
            fontWeight: "600",
            cursor: isSyncing ? "wait" : "pointer",
            fontFamily: "inherit",
          }}
        >
          <SyncIcon
            style={{
              fontSize: "0.85rem",
              transform: isSyncing ? "rotate(180deg)" : "none",
              transition: "transform 0.5s ease",
            }}
          />
          {isSyncing ? "Syncing..." : "Sync NSE"}
        </button>
      </div>
    </div>
  );
};

export default WatchList;
