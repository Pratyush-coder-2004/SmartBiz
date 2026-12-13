import React, { useEffect, useState, useCallback } from "react";
import {
  getDashboard,
  getProducts,
  getAiInsights,
  getExpiryAlerts
} from "../services/api";
import StatCard from "../components/StatCard";

export default function Dashboard() {
  const [stats, setStats] = useState({
    total_products: 0,
    total_customers: 0,
    total_stock: 0,
    low_stock_products: 0,
    inventory_cost: 0
  });

  const [products, setProducts] = useState([]);
  const [insights, setInsights] = useState([]);
  const [expiryData, setExpiryData] = useState({
    expired_count: 0,
    urgent_count: 0,
    upcoming_count: 0,
    total_at_risk_value: 0,
    items: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [
        dashboardResponse,
        productsResponse,
        insightsResponse,
        expiryResponse
      ] = await Promise.all([
        getDashboard(),
        getProducts(),
        getAiInsights(),
        getExpiryAlerts()
      ]);

      if (!dashboardResponse.data.success) {
        throw new Error("Dashboard data could not be loaded");
      }

      setStats(dashboardResponse.data.data || {});
      setProducts(productsResponse.data.data || []);
      setInsights(insightsResponse.data?.data || []);
      setExpiryData(
        expiryResponse.data?.data || {
          expired_count: 0,
          urgent_count: 0,
          upcoming_count: 0,
          total_at_risk_value: 0,
          items: []
        }
      );
    } catch (err) {
      console.error("Dashboard Error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to connect to backend"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(Number(amount || 0));

  const lowStockProducts = products.filter(
    (product) =>
      Number(product.stock_quantity || 0) <=
      Number(product.min_stock_level || 0)
  );

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Business Dashboard</h2>
          <p>Welcome to SmartBiz Management System</p>
        </div>

        <button
          className="primary-button"
          onClick={loadDashboard}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh"}
        </button>
      </div>

      {error && (
        <div className="dashboard-error">
          <strong>Dashboard Error</strong>
          <p>{error}</p>
        </div>
      )}

      <div className="stats-grid">
        <StatCard
          title="Total Products"
          value={stats.total_products}
          subtitle="Products in inventory"
          icon="📦"
          color="blue"
          loading={loading}
        />

        <StatCard
          title="Total Customers"
          value={stats.total_customers}
          subtitle="Registered customers"
          icon="👥"
          color="green"
          loading={loading}
        />

        <StatCard
          title="Total Stock"
          value={stats.total_stock}
          subtitle="Units available"
          icon="📊"
          color="purple"
          loading={loading}
        />

        <StatCard
          title="Low Stock"
          value={stats.low_stock_products}
          subtitle="Products needing attention"
          icon="⚠️"
          color="orange"
          loading={loading}
        />
      </div>

      <div className="inventory-value-card">
        <div>
          <p>Total Inventory Purchase Value</p>
          <h2>
            {loading
              ? "Loading..."
              : formatCurrency(stats.inventory_cost)}
          </h2>
          <span>
            Calculated using purchase price × current stock
          </span>
        </div>

        <div className="inventory-value-icon">₹</div>
      </div>

      {/* SMARTBIZ AI BUSINESS ASSISTANT */}
      <div className="ai-assistant-card">
        <div className="ai-assistant-header">
          <div>
            <span className="ai-badge">✨ SmartBiz AI Assistant</span>
            <h3>Intelligent Business Insights & Recommendations</h3>
          </div>
          <span className="ai-subtext">
            Real-time analysis of sales, profit margins & stock
          </span>
        </div>

        {loading ? (
          <p className="empty-state">Analyzing business data...</p>
        ) : insights.length === 0 ? (
          <p className="empty-state">
            Add products and create invoices to see smart insights.
          </p>
        ) : (
          <div className="ai-insights-grid">
            {insights.map((item, idx) => (
              <div
                key={idx}
                className={`ai-insight-item ai-${item.type || "info"}`}
              >
                <span className="ai-category">{item.category}</span>
                <h4>{item.title}</h4>
                <p>{item.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* EXPIRY & BATCH ALERTS */}
      <div className="stock-card">
        <div className="section-heading">
          <div>
            <h3>Expiry & Batch Alerts</h3>
            <p>
              Expired: {expiryData.expired_count || 0} | Urgent (≤7 days):{" "}
              {expiryData.urgent_count || 0} | At-Risk Stock Value:{" "}
              {formatCurrency(expiryData.total_at_risk_value)}
            </p>
          </div>

          <span className="stock-count">
            {(expiryData.items || []).length} Alert(s)
          </span>
        </div>

        {loading ? (
          <p className="empty-state">Checking expiry dates...</p>
        ) : (expiryData.items || []).length === 0 ? (
          <p className="success-state">
            ✓ No expired or near-expiry products in the next 30 days.
          </p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Batch</th>
                  <th>Stock</th>
                  <th>Expiry Date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {expiryData.items.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.batch_number}</td>
                    <td className="low-stock-number">{item.quantity}</td>
                    <td>{item.expiry_date}</td>
                    <td>
                      <span className="badge low-stock-badge">
                        {item.days_left < 0
                          ? `Expired (${Math.abs(item.days_left)}d ago)`
                          : `${item.days_left} day(s) left`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* LOW STOCK PRODUCTS */}
      <div className="stock-card">
        <div className="section-heading">
          <div>
            <h3>Low Stock Products</h3>
            <p>Products that need restocking</p>
          </div>

          <span className="stock-count">
            {lowStockProducts.length} Products
          </span>
        </div>

        {loading ? (
          <p className="empty-state">Loading products...</p>
        ) : lowStockProducts.length === 0 ? (
          <p className="success-state">
            ✓ All products have sufficient stock.
          </p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Barcode</th>
                  <th>Current Stock</th>
                  <th>Minimum Stock</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {lowStockProducts.map((product) => (
                  <tr key={product.id}>
                    <td>{product.name || product.product_name}</td>
                    <td>{product.barcode || product.sku || "-"}</td>
                    <td className="low-stock-number">
                      {product.stock_quantity ?? product.quantity ?? 0}
                    </td>
                    <td>
                      {product.min_stock_level ?? product.min_stock ?? 0}
                    </td>
                    <td>
                      <span className="badge low-stock-badge">
                        Low Stock
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}