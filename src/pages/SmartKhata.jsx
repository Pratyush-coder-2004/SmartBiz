import React, { useEffect, useState, useCallback } from "react";
import {
  getKhataSummary,
  getCustomerKhataLedger,
  recordKhataTransaction
} from "../services/api";

export default function SmartKhata() {
  const [summary, setSummary] = useState({
    total_receivable: 0,
    customers_with_due: 0,
    customers: []
  });
  const [search, setSearch] = useState("");
  const [filterOnlyDue, setFilterOnlyDue] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Selected customer for payment / ledger
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [txType, setTxType] = useState("PAYMENT");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadKhata = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await getKhataSummary();
      if (res.data?.success) {
        setSummary(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load Smart Khata");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKhata();
  }, [loadKhata]);

  const openCustomerLedger = async (customer, defaultType = "PAYMENT") => {
    setSelectedCustomer(customer);
    setTxType(defaultType);
    setAmount(defaultType === "PAYMENT" && customer.total_due > 0 ? String(customer.total_due) : "");
    setNote("");
    try {
      const res = await getCustomerKhataLedger(customer.id);
      if (res.data?.success) {
        setLedger(res.data.data.transactions || []);
      }
    } catch {
      setLedger([]);
    }
  };

  const handleRecordTransaction = async (e) => {
    e.preventDefault();
    if (!selectedCustomer || Number(amount) <= 0) return;

    try {
      setSubmitting(true);
      const res = await recordKhataTransaction({
        customer_id: selectedCustomer.id,
        transaction_type: txType,
        amount: Number(amount),
        payment_method: paymentMethod,
        note
      });

      if (res.data?.success) {
        const updatedDue = res.data.data.new_total_due;
        setSelectedCustomer((prev) => ({ ...prev, total_due: updatedDue }));
        setAmount("");
        setNote("");
        await loadKhata();
        const ledgerRes = await getCustomerKhataLedger(selectedCustomer.id);
        setLedger(ledgerRes.data?.data?.transactions || []);
      }
    } catch (err) {
      alert(err.response?.data?.message || "Unable to save transaction");
    } finally {
      setSubmitting(false);
    }
  };

  const sendWhatsAppReminder = (customer) => {
    const cleanPhone = String(customer.phone || "").replace(/\D/g, "");
    const phoneWithCode = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const message = encodeURIComponent(
      `Hello ${customer.name}, friendly reminder from SmartBiz: your pending Khata balance is ₹${Number(
        customer.total_due
      ).toFixed(2)}. Please clear the due at your convenience. Thank you!`
    );
    const url = phoneWithCode
      ? `https://wa.me/${phoneWithCode}?text=${message}`
      : `https://wa.me/?text=${message}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const filteredCustomers = (summary.customers || []).filter((c) => {
    const matchesSearch =
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search);
    const matchesFilter = filterOnlyDue ? Number(c.total_due) > 0 : true;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Smart Khata (Digital Udhaar Ledger)</h2>
          <p>Track customer credit, record partial payments & send WhatsApp reminders</p>
        </div>
        <button className="primary-button" onClick={loadKhata} disabled={loading}>
          {loading ? "Refreshing..." : "↻ Refresh"}
        </button>
      </div>

      {error && (
        <div className="dashboard-error">
          <strong>Error</strong>
          <p>{error}</p>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Market Receivable (Baki)</span>
          <h3 className="stat-value" style={{ color: "#dc2626" }}>
            ₹{Number(summary.total_receivable || 0).toFixed(2)}
          </h3>
          <span className="stat-sub">Total pending across all customers</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Customers with Pending Due</span>
          <h3 className="stat-value">{summary.customers_with_due || 0}</h3>
          <span className="stat-sub">Active credit accounts</span>
        </div>
      </div>

      {/* FILTER BAR */}
      <div className="stock-card" style={{ marginTop: "18px" }}>
        <div className="section-heading" style={{ gap: "12px", flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="Search customer by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              minWidth: "260px"
            }}
          />

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" }}>
            <input
              type="checkbox"
              checked={filterOnlyDue}
              onChange={(e) => setFilterOnlyDue(e.target.checked)}
            />
            Show only customers with pending due
          </label>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Pending Due</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: "center", padding: "20px" }}>
                    No customers found.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.phone || "-"}</td>
                    <td style={{ fontWeight: 700, color: c.total_due > 0 ? "#dc2626" : "#16a34a" }}>
                      ₹{Number(c.total_due).toFixed(2)}
                    </td>
                    <td>
                      <span className={`badge ${c.total_due > 0 ? "low-stock-badge" : ""}`}>
                        {c.total_due > 0 ? "Payment Pending" : "Settled"}
                      </span>
                    </td>
                    <td style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        className="primary-button"
                        style={{ padding: "6px 12px", fontSize: "12px" }}
                        onClick={() => openCustomerLedger(c, "PAYMENT")}
                      >
                        + Receive / Ledger
                      </button>

                      {c.total_due > 0 && (
                        <button
                          type="button"
                          onClick={() => sendWhatsAppReminder(c)}
                          style={{
                            padding: "6px 12px",
                            fontSize: "12px",
                            borderRadius: "8px",
                            border: "1px solid #16a34a",
                            background: "#f0fdf4",
                            color: "#15803d",
                            fontWeight: 600,
                            cursor: "pointer"
                          }}
                        >
                          WhatsApp Reminder
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* LEDGER & PAYMENT MODAL */}
      {selectedCustomer && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 1000
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "14px",
              maxWidth: "620px",
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "24px"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3 style={{ margin: 0 }}>{selectedCustomer.name} — Khata Ledger</h3>
                <p style={{ margin: "4px 0 0", color: "#dc2626", fontWeight: 700 }}>
                  Current Balance Due: ₹{Number(selectedCustomer.total_due).toFixed(2)}
                </p>
              </div>
              <button
                onClick={() => setSelectedCustomer(null)}
                style={{ border: "none", background: "transparent", fontSize: "20px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRecordTransaction} style={{ marginTop: "16px", display: "grid", gap: "10px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value)}
                  style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                >
                  <option value="PAYMENT">Receive Payment (- Due)</option>
                  <option value="CREDIT">Add Udhaar / Credit (+ Due)</option>
                </select>

                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  placeholder="Amount (₹)"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "10px" }}>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>

                <input
                  type="text"
                  placeholder="Optional note (e.g., Partial payment)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                />
              </div>

              <button type="submit" className="primary-button" disabled={submitting}>
                {submitting ? "Saving..." : "Save Khata Entry"}
              </button>
            </form>

            <h4 style={{ marginTop: "22px", marginBottom: "10px" }}>Transaction History</h4>
            {ledger.length === 0 ? (
              <p className="empty-state">No Khata transactions yet for this customer.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((tx) => (
                    <tr key={tx.id}>
                      <td>{new Date(tx.created_at).toLocaleDateString("en-IN")}</td>
                      <td style={{ fontWeight: 700, color: tx.transaction_type === "PAYMENT" ? "#16a34a" : "#dc2626" }}>
                        {tx.transaction_type === "PAYMENT" ? "PAID" : "UDHAAR"}
                      </td>
                      <td>₹{Number(tx.amount).toFixed(2)}</td>
                      <td>{tx.note || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}