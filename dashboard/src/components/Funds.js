import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../constants/api";

const Funds = () => {
  const { user } = useAuth();
  const [funds, setFunds] = useState(100000);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("ADD"); // "ADD" or "WITHDRAW"
  const [amount, setAmount] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchFunds = useCallback(() => {
    if (!user) return;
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
        console.error("Error fetching funds:", err);
      });
  }, [user]);

  useEffect(() => {
    fetchFunds();

    const handleUpdate = () => fetchFunds();
    window.addEventListener("orderPlaced", handleUpdate);
    window.addEventListener("fundsUpdated", handleUpdate);

    return () => {
      window.removeEventListener("orderPlaced", handleUpdate);
      window.removeEventListener("fundsUpdated", handleUpdate);
    };
  }, [fetchFunds]);

  const handleOpenModal = (mode) => {
    setModalMode(mode);
    setAmount("");
    setStatusMsg("");
    setIsModalOpen(true);
  };

  const handleTransaction = async () => {
    const val = Number(amount);
    if (!val || val <= 0) {
      setStatusMsg("Please enter a valid amount greater than 0");
      return;
    }
    if (modalMode === "WITHDRAW" && val > funds) {
      setStatusMsg(`Insufficient available margin! Maximum withdrawable: ₹${funds.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`);
      return;
    }

    setIsSubmitting(true);
    setStatusMsg("");

    try {
      const res = await axios.post(
        `${API_BASE_URL}/user/funds`,
        { amount: val, type: modalMode },
        { headers: { Authorization: user } }
      );
      if (res.data && res.data.funds !== undefined) {
        setFunds(res.data.funds);
        window.dispatchEvent(new CustomEvent("fundsUpdated", { detail: { funds: res.data.funds } }));
      }
      setIsModalOpen(false);
    } catch (err) {
      setStatusMsg(err.response?.data?.error || "Transaction failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const usedMargin = Math.max(0, 100000 - funds);

  return (
    <div style={{ maxWidth: "1100px" }}>
      <div style={{ marginBottom: "20px" }}>
        <h3 className="title" style={{ margin: 0 }}>
          Funds & Margins
        </h3>
        <p style={{ margin: "4px 0 0 0", fontSize: "0.85rem", color: "#64748b" }}>
          Manage your trading capital, instant deposits via UPI, and withdrawal requests.
        </p>
      </div>

      <div className="funds">
        <div>
          <p style={{ fontWeight: "600", color: "#0f172a", margin: 0, fontSize: "0.95rem" }}>
            Instant, zero-cost fund transfers with UPI
          </p>
          <p style={{ fontSize: "0.8rem", color: "#64748b", margin: "4px 0 0 0" }}>
            Supports Google Pay, PhonePe, Paytm, and BHIM UPI with zero gateway fees
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button className="btn btn-green" onClick={() => handleOpenModal("ADD")}>
            + Add Funds
          </button>
          <button className="btn btn-blue" onClick={() => handleOpenModal("WITHDRAW")}>
            Withdraw
          </button>
        </div>
      </div>

      {isModalOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              padding: "28px",
              borderRadius: "12px",
              width: "400px",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
              border: "1px solid #e2e8f0",
            }}
          >
            <h4 style={{ margin: "0 0 8px 0", color: "#0f172a", fontSize: "1.15rem", fontWeight: "700" }}>
              {modalMode === "ADD" ? "Add Funds to Trading Account" : "Withdraw Funds"}
            </h4>
            <p style={{ margin: "0 0 16px 0", fontSize: "0.8rem", color: "#64748b" }}>
              {modalMode === "ADD"
                ? "Simulate an instant UPI deposit to your trading margin."
                : "Transfer funds from your available margin back to your bank."}
            </p>

            {statusMsg && (
              <p style={{ color: "#dc2626", fontSize: "0.85rem", margin: "0 0 12px 0", fontWeight: "500" }}>
                {statusMsg}
              </p>
            )}

            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", fontSize: "0.8rem", fontWeight: "600", color: "#475569", marginBottom: "6px" }}>
                Amount (₹)
              </label>
              <input
                type="number"
                min="100"
                placeholder="e.g. 10000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  fontSize: "1.05rem",
                  fontWeight: "600",
                  border: "1px solid #cbd5e1",
                  borderRadius: "6px",
                  boxSizing: "border-box",
                  outline: "none",
                  fontFamily: "inherit",
                }}
              />
            </div>

            {modalMode === "ADD" && (
              <div style={{ display: "flex", gap: "8px", marginBottom: "24px" }}>
                {[1000, 5000, 10000, 25000].map((quickAmt) => (
                  <button
                    key={quickAmt}
                    type="button"
                    onClick={() => setAmount(quickAmt.toString())}
                    style={{
                      flex: 1,
                      padding: "6px 0",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: "6px",
                      cursor: "pointer",
                      color: "#334155",
                      transition: "all 0.15s ease",
                    }}
                  >
                    +₹{quickAmt >= 1000 ? `${quickAmt / 1000}k` : quickAmt}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                className="btn btn-grey"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
                style={{ padding: "10px 18px" }}
              >
                Cancel
              </button>
              <button
                className={`btn ${modalMode === "ADD" ? "btn-green" : "btn-blue"}`}
                onClick={handleTransaction}
                disabled={isSubmitting}
                style={{ padding: "10px 20px" }}
              >
                {isSubmitting
                  ? "Processing..."
                  : modalMode === "ADD"
                  ? "Add via UPI"
                  : "Confirm Withdrawal"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="row">
        <div className="col">
          <div className="table">
            <p style={{ margin: "0 0 16px 0", fontSize: "0.85rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", color: "#475569" }}>
              Equity Margin Breakdown
            </p>
            <div className="data">
              <p>Available margin</p>
              <p className="imp colored">
                ₹{Number(funds).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="data">
              <p>Used margin</p>
              <p className="imp" style={{ color: usedMargin > 0 ? "#ea580c" : "#64748b" }}>
                ₹{Number(usedMargin).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="data">
              <p>Available cash</p>
              <p className="imp">
                ₹{Number(funds).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <hr />
            <div className="data">
              <p>Opening Balance</p>
              <p style={{ fontWeight: "600", color: "#0f172a" }}>
                ₹{Number(funds + usedMargin).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="data">
              <p>SPAN Margin</p>
              <p style={{ color: "#64748b" }}>0.00</p>
            </div>
            <div className="data">
              <p>Delivery margin</p>
              <p style={{ color: "#64748b" }}>0.00</p>
            </div>
            <div className="data">
              <p>Exposure</p>
              <p style={{ color: "#64748b" }}>0.00</p>
            </div>
            <div className="data">
              <p>Options premium</p>
              <p style={{ color: "#64748b" }}>0.00</p>
            </div>
            <hr />
            <div className="data">
              <p>Collateral (Liquid funds)</p>
              <p style={{ color: "#64748b" }}>0.00</p>
            </div>
            <div className="data">
              <p>Collateral (Equity)</p>
              <p style={{ color: "#64748b" }}>0.00</p>
            </div>
            <div className="data">
              <p style={{ fontWeight: "600", color: "#0f172a" }}>Total Collateral</p>
              <p style={{ fontWeight: "600", color: "#0f172a" }}>0.00</p>
            </div>
          </div>
        </div>

        <div className="col">
          <div className="commodity">
            <h4 style={{ margin: "0 0 8px 0", color: "#0f172a", fontSize: "1.1rem" }}>
              Commodity Trading Account
            </h4>
            <p>
              You don't have an active commodity segment enabled yet. Trade MCX Gold, Silver, Crude Oil and Natural Gas.
            </p>
            <button
              className="btn btn-blue"
              onClick={() => alert("Commodity segment activation request submitted successfully!")}
            >
              Open Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Funds;
