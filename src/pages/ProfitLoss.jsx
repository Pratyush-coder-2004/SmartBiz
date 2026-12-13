import React, { useEffect, useState, useCallback } from "react";
import { getProfitLoss, addExpense, deleteExpense } from "../services/api";

export default function ProfitLoss() {
  const [data, setData] = useState({
    gross_billed: 0,
    gst_collected: 0,
    discounts_given: 0,
    net_sales: 0,
    total_cogs: 0,
    gross_profit: 0,
    total_expenses: 0,
    net_profit: 0,
    profit_margin_pct: 0,
    product_profits: [],
    expenses: []
  });
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);

  // Expense form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Rent & Utilities");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [savingExpense, setSavingExpense] = useState(false);

  const loadProfitLoss = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      const res = await getProfitLoss(params);
      if (res.data?.success) {
        setData(res.data.data);
      }
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadProfitLoss();
  }, [loadProfitLoss]);

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!title.trim() || Number(amount) <= 0) return;
    try {
      setSavingExpense(true);
      await addExpense({
        title,
        category,
        amount: Number(amount),
        expense_date: expenseDate
      });
      setTitle("");
      setAmount("");
      await loadProfitLoss();
    } finally {
      setSavingExpense(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    await deleteExpense(id);
    await loadProfitLoss();
  };

  const fmt = (val) => `₹${Number(val || 0).toFixed(2)}`;

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Profit & Loss Analytics</h2>
          <p>True net profit calculation excluding GST, deducting COGS & shop expenses</p>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            style={{ padding: "8px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            style={{ padding: "8px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
          />
          <button className="primary-button" onClick={loadProfitLoss} disabled={loading}>
            {loading ? "Loading..." : "Apply Filter"}
          </button>
        </div>
      </div>

      {/* P&L WATERFALL CARDS */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Net Sales (Excl. GST)</span>
          <h3 className="stat-value">{fmt(data.net_sales)}</h3>
          <span className="stat-sub">GST Collected: {fmt(data.gst_collected)}</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Purchase Cost (COGS)</span>
          <h3 className="stat-value">{fmt(data.total_cogs)}</h3>
          <span className="stat-sub">Gross Profit: {fmt(data.gross_profit)}</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Operating Expenses</span>
          <h3 className="stat-value" style={{ color: "#d97706" }}>
            {fmt(data.total_expenses)}
          </h3>
          <span className="stat-sub">Rent, electricity, salary, etc.</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Net Profit ({data.profit_margin_pct}%)</span>
          <h3
            className="stat-value"
            style={{ color: data.net_profit >= 0 ? "#16a34a" : "#dc2626" }}
          >
            {fmt(data.net_profit)}
          </h3>
          <span className="stat-sub">Actual take-home business profit</span>
        </div>
      </div>

      {/* PRODUCT-WISE PROFITABILITY */}
      <div className="stock-card" style={{ marginTop: "18px" }}>
        <div className="section-heading">
          <div>
            <h3>Product-Wise Profit Breakdown</h3>
            <p>Revenue vs. Purchase Cost per sold item</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Units Sold</th>
                <th>Revenue</th>
                <th>Purchase Cost</th>
                <th>Net Profit</th>
              </tr>
            </thead>
            <tbody>
              {data.product_profits.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: "center", padding: "18px" }}>
                    No sales recorded for this period.
                  </td>
                </tr>
              ) : (
                data.product_profits.map((p, idx) => (
                  <tr key={idx}>
                    <td><strong>{p.product_name}</strong></td>
                    <td>{p.qty_sold}</td>
                    <td>{fmt(p.revenue)}</td>
                    <td>{fmt(p.cost)}</td>
                    <td style={{ fontWeight: 700, color: p.profit >= 0 ? "#16a34a" : "#dc2626" }}>
                      {fmt(p.profit)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* OPERATING EXPENSES TRACKER */}
      <div className="stock-card" style={{ marginTop: "18px" }}>
        <div className="section-heading">
          <div>
            <h3>Shop Operating Expenses</h3>
            <p>Log daily or monthly overheads to compute accurate Net Profit</p>
          </div>
        </div>

        <form onSubmit={handleAddExpense} className="product-form-grid" style={{ marginBottom: "16px" }}>
          <div className="product-field">
            <label>Expense Title</label>
            <input
              type="text"
              required
              placeholder="e.g., Shop Electricity Bill"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="product-field">
            <label>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="Rent & Utilities">Rent & Utilities</option>
              <option value="Staff Salary">Staff Salary</option>
              <option value="Packaging & Transport">Packaging & Transport</option>
              <option value="Maintenance">Maintenance</option>
              <option value="General">General</option>
            </select>
          </div>

          <div className="product-field">
            <label>Amount (₹)</label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="product-field">
            <label>Date</label>
            <input
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </div>

          <div className="product-field" style={{ justifyContent: "flex-end" }}>
            <button type="submit" className="primary-button" disabled={savingExpense}>
              {savingExpense ? "Adding..." : "+ Add Expense"}
            </button>
          </div>
        </form>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Title</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.expenses.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: "center", padding: "18px" }}>
                    No operating expenses recorded yet.
                  </td>
                </tr>
              ) : (
                data.expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td>{exp.expense_date}</td>
                    <td><strong>{exp.title}</strong></td>
                    <td>{exp.category}</td>
                    <td style={{ color: "#d97706", fontWeight: 600 }}>{fmt(exp.amount)}</td>
                    <td>
                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => handleDeleteExpense(exp.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}