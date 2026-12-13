import { useEffect, useState, useCallback } from "react";
import {
  getInvoices,
  getInvoiceDetails,
  getSettings,
  getCustomers
} from "../services/api";
import { printThermalReceipt } from "../utils/thermalPrint";
import { shareInvoiceOnWhatsApp } from "../utils/whatsappShare";

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [customersMap, setCustomersMap] = useState({});
  const [settings, setSettings] = useState({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [error, setError] = useState("");

  // Invoice preview modal state
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const loadInvoices = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [invRes, settingsRes, custRes] = await Promise.all([
        getInvoices(),
        getSettings(),
        getCustomers()
      ]);

      setInvoices(invRes.data?.data || []);
      setSettings(settingsRes.data?.data || {});

      const phoneLookup = {};
      (custRes.data?.data || []).forEach((c) => {
        phoneLookup[c.id] = c.phone || "";
      });
      setCustomersMap(phoneLookup);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const fetchFullInvoice = async (invoice) => {
    setActionLoadingId(invoice.id);
    try {
      const res = await getInvoiceDetails(invoice.id);
      return res.data?.data || { ...invoice, items: [] };
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleViewDetails = async (invoice) => {
    const full = await fetchFullInvoice(invoice);
    setSelectedInvoice(full);
  };

  const handlePrint80mm = async (invoice) => {
    const full = invoice.items ? invoice : await fetchFullInvoice(invoice);
    printThermalReceipt({
      invoice: full,
      items: full.items || [],
      settings
    });
  };

  const handleWhatsApp = async (invoice) => {
    const full = invoice.items ? invoice : await fetchFullInvoice(invoice);
    const phone = full.customer_id ? customersMap[full.customer_id] || "" : "";
    shareInvoiceOnWhatsApp({
      invoice: full,
      items: full.items || [],
      settings,
      customerPhone: phone
    });
  };

  const filteredInvoices = invoices.filter((inv) => {
    const q = search.toLowerCase();
    return (
      String(inv.id).includes(q) ||
      (inv.customer_name || "").toLowerCase().includes(q) ||
      (inv.payment_method || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Invoices & Receipts</h2>
          <p>View bills, print 80mm thermal receipts & share digital invoices on WhatsApp</p>
        </div>
        <button className="primary-button" onClick={loadInvoices} disabled={loading}>
          {loading ? "Refreshing..." : "↻ Refresh"}
        </button>
      </div>

      {error && <div className="dashboard-error">{error}</div>}

      <div className="stock-card">
        <div className="section-heading" style={{ flexWrap: "wrap", gap: "12px" }}>
          <input
            type="text"
            placeholder="Search by invoice #, customer name, or payment method..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              minWidth: "280px"
            }}
          />
          <span className="stock-count">{filteredInvoices.length} Invoice(s)</span>
        </div>

        {loading ? (
          <p className="empty-state">Loading invoices...</p>
        ) : filteredInvoices.length === 0 ? (
          <p className="empty-state">No invoices found.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Bill #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Paid / Due</th>
                  <th>Method</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((inv) => {
                  const total = Number(inv.total_amount || 0);
                  const due = Number(inv.due_amount || 0);
                  const isBusy = actionLoadingId === inv.id;

                  return (
                    <tr key={inv.id}>
                      <td><strong>#INV-{inv.id}</strong></td>
                      <td>
                        {inv.created_at
                          ? new Date(inv.created_at).toLocaleDateString("en-IN")
                          : "-"}
                      </td>
                      <td>{inv.customer_name || "Walk-in Customer"}</td>
                      <td><strong>₹{total.toFixed(2)}</strong></td>
                      <td>
                        {due > 0 ? (
                          <span style={{ color: "#dc2626", fontWeight: 600 }}>
                            Due: ₹{due.toFixed(2)}
                          </span>
                        ) : (
                          <span style={{ color: "#16a34a", fontWeight: 600 }}>
                            Paid
                          </span>
                        )}
                      </td>
                      <td>{inv.payment_method || "Cash"}</td>
                      <td style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => handleViewDetails(inv)}
                          disabled={isBusy}
                          style={{
                            padding: "6px 10px",
                            fontSize: "12px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            background: "#f8fafc",
                            cursor: "pointer"
                          }}
                        >
                          View
                        </button>

                        <button
                          type="button"
                          className="primary-button"
                          onClick={() => handlePrint80mm(inv)}
                          disabled={isBusy}
                          style={{ padding: "6px 10px", fontSize: "12px" }}
                        >
                          🖨️ 80mm Print
                        </button>

                        <button
                          type="button"
                          onClick={() => handleWhatsApp(inv)}
                          disabled={isBusy}
                          style={{
                            padding: "6px 10px",
                            fontSize: "12px",
                            borderRadius: "6px",
                            border: "1px solid #16a34a",
                            background: "#f0fdf4",
                            color: "#15803d",
                            fontWeight: 600,
                            cursor: "pointer"
                          }}
                        >
                          📲 WhatsApp
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* RECEIPT PREVIEW MODAL */}
      {selectedInvoice && (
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
              maxWidth: "460px",
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "22px"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>Invoice #INV-{selectedInvoice.id}</h3>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                style={{ border: "none", background: "transparent", fontSize: "20px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            <p style={{ margin: "6px 0 14px", fontSize: "13px", color: "#475569" }}>
              Customer: <strong>{selectedInvoice.customer_name}</strong> •{" "}
              {selectedInvoice.payment_method}
            </p>

            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {(selectedInvoice.items || []).map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.product_name}</td>
                    <td>{item.quantity}</td>
                    <td>₹{Number(item.price).toFixed(2)}</td>
                    <td>₹{Number(item.total).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ marginTop: "14px", textAlign: "right", fontSize: "14px" }}>
              <div>Subtotal: ₹{Number(selectedInvoice.subtotal || 0).toFixed(2)}</div>
              <div>Tax: ₹{Number(selectedInvoice.tax_amount || 0).toFixed(2)}</div>
              <div>Discount: - ₹{Number(selectedInvoice.discount || 0).toFixed(2)}</div>
              <div style={{ fontSize: "16px", fontWeight: 700, marginTop: "4px" }}>
                Grand Total: ₹{Number(selectedInvoice.total_amount || 0).toFixed(2)}
              </div>
              {Number(selectedInvoice.due_amount || 0) > 0 && (
                <div style={{ color: "#dc2626", fontWeight: 700 }}>
                  Balance Due: ₹{Number(selectedInvoice.due_amount).toFixed(2)}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "18px" }}>
              <button
                type="button"
                className="primary-button"
                style={{ flex: 1 }}
                onClick={() => handlePrint80mm(selectedInvoice)}
              >
                🖨️ Print 80mm Receipt
              </button>
              <button
                type="button"
                style={{
                  flex: 1,
                  borderRadius: "8px",
                  border: "1px solid #16a34a",
                  background: "#f0fdf4",
                  color: "#15803d",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
                onClick={() => handleWhatsApp(selectedInvoice)}
              >
                📲 Share on WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}