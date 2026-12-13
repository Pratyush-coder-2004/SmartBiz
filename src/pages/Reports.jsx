import { useEffect, useState } from "react";
import { getReportsSummary } from "../services/api";

function Reports() {
  const [report, setReport] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReports = async (filters = {}) => {
    try {
      setLoading(true);
      setError("");
      const params = {};
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;

      const res = await getReportsSummary(params);
      setReport(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load business reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    loadReports({ start_date: startDate, end_date: endDate });
  };

  const handleReset = () => {
    setStartDate("");
    setEndDate("");
    loadReports({});
  };

  const handleExportCSV = () => {
    if (!report || !report.recent_invoices?.length) return;

    const headers = ["Invoice ID", "Customer", "Payment Method", "Subtotal", "Tax", "Discount", "Total Amount", "Date"];
    const rows = report.recent_invoices.map((inv) => [
      inv.id,
      `"${(inv.customer_name || "Walk-in Customer").replace(/"/g, '""')}"`,
      inv.payment_method || "Cash",
      inv.subtotal || 0,
      inv.tax_amount || 0,
      inv.discount || 0,
      inv.total_amount || 0,
      inv.created_at ? new Date(inv.created_at).toLocaleDateString() : ""
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `smartbiz_sales_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Business Reports & Analytics</h2>
          <p>Analyze sales performance, payment breakdown, top products, and stock value.</p>
        </div>
        <button
          type="button"
          className="primary-button"
          onClick={handleExportCSV}
          disabled={!report?.recent_invoices?.length}
        >
          Export Sales CSV
        </button>
      </div>

      {error && <div className="dashboard-error">{error}</div>}

      <div className="product-form-card">
        <div className="section-heading">
          <h3>Filter by Date Range</h3>
        </div>
        <form onSubmit={handleFilter} className="product-form-grid">
          <div className="product-field">
            <label>Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div className="product-field">
            <label>End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="product-field" style={{ justifyContent: "flex-end" }}>
            <div className="product-form-actions" style={{ marginTop: 0 }}>
              <button type="submit" className="primary-button">
                Apply Filter
              </button>
              {(startDate || endDate) && (
                <button type="button" className="secondary-button" onClick={handleReset}>
                  Reset
                </button>
              )}
            </div>
          </div>
        </form>
      </div>

      {loading ? (
        <div className="empty-state">Generating reports...</div>
      ) : report ? (
        <>
          <div className="report-kpi-grid">
            <div className="report-kpi-card">
              <span>Total Sales Revenue</span>
              <strong>₹{Number(report.total_revenue || 0).toFixed(2)}</strong>
              <small>From {report.total_invoices} invoices</small>
            </div>

            <div className="report-kpi-card">
              <span>Total Tax Collected</span>
              <strong>₹{Number(report.total_tax || 0).toFixed(2)}</strong>
              <small>Discounts given: ₹{Number(report.total_discount || 0).toFixed(2)}</small>
            </div>

            <div className="report-kpi-card">
              <span>Stock Purchase Value</span>
              <strong>₹{Number(report.inventory_purchase_value || 0).toFixed(2)}</strong>
              <small>Current cost valuation</small>
            </div>

            <div className="report-kpi-card">
              <span>Expected Retail Value</span>
              <strong>₹{Number(report.inventory_retail_value || 0).toFixed(2)}</strong>
              <small>Potential selling revenue</small>
            </div>
          </div>

          <div className="product-list-card">
            <div className="section-heading">
              <h3>Sales by Payment Method</h3>
            </div>
            {Object.keys(report.payment_breakdown || {}).length === 0 ? (
              <div className="empty-state">No payment records in selected period.</div>
            ) : (
              <div className="payment-grid">
                {Object.entries(report.payment_breakdown).map(([method, amount]) => (
                  <div key={method} className="payment-card">
                    <span>{method}</span>
                    <strong>₹{Number(amount).toFixed(2)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="product-list-card">
            <div className="section-heading">
              <h3>Top Selling Products</h3>
            </div>
            {!report.top_products?.length ? (
              <div className="empty-state">No product sales recorded yet.</div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Product Name</th>
                      <th>Units Sold</th>
                      <th>Total Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.top_products.map((item, index) => (
                      <tr key={item.product_name}>
                        <td>#{index + 1}</td>
                        <td>{item.product_name}</td>
                        <td>{item.total_qty}</td>
                        <td><strong>₹{Number(item.total_revenue).toFixed(2)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default Reports;