import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CircleAlert,
  IndianRupee,
  Package,
  Plus,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import {
  getAiInsights,
  getDashboard,
  getExpiryAlerts,
  getInvoices,
  getProducts,
  getProfitLoss,
  getReportsSummary,
} from "../services/api";
import SalesChart from "../components/SalesChart";
import StatCard from "../components/StatCard";

const EMPTY_EXPIRY_DATA = {
  expired_count: 0,
  urgent_count: 0,
  upcoming_count: 0,
  total_at_risk_value: 0,
  items: [],
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

const formatDate = (date) => {
  if (!date) return "—";
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? "—"
    : parsedDate.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

export default function Dashboard({
  onCreateSale,
  onViewInvoices,
  onViewProducts,
}) {
  const [stats, setStats] = useState({});
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [revenue, setRevenue] = useState(0);
  const [salesCount, setSalesCount] = useState(0);
  const [netProfit, setNetProfit] = useState(0);
  const [insights, setInsights] = useState([]);
  const [expiryData, setExpiryData] = useState(EMPTY_EXPIRY_DATA);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [
        dashboardResponse,
        productsResponse,
        invoicesResponse,
        reportsResponse,
        profitLossResponse,
        insightsResponse,
        expiryResponse,
      ] = await Promise.all([
        getDashboard(),
        getProducts(),
        getInvoices(),
        getReportsSummary(),
        getProfitLoss(),
        getAiInsights(),
        getExpiryAlerts(),
      ]);

      setStats(dashboardResponse.data.data || {});
      setProducts(productsResponse.data.data || []);
      setInvoices(invoicesResponse.data.data || []);
      setRevenue(reportsResponse.data.data?.total_revenue || 0);
      setSalesCount(reportsResponse.data.data?.total_invoices || 0);
      setNetProfit(profitLossResponse.data.data?.net_profit || 0);
      setInsights(insightsResponse.data?.data || []);
      setExpiryData(expiryResponse.data?.data || EMPTY_EXPIRY_DATA);
    } catch (err) {
      console.error("Dashboard Error:", err);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load business overview.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const availableYears = useMemo(() => {
    const years = new Set([new Date().getFullYear()]);
    invoices.forEach((invoice) => {
      const date = new Date(invoice.created_at);
      if (!Number.isNaN(date.getTime())) years.add(date.getFullYear());
    });
    return [...years].sort((a, b) => b - a);
  }, [invoices]);

  const chartData = useMemo(() => {
    const monthlySales = Array.from({ length: 12 }, (_, month) => ({
      month: new Date(selectedYear, month).toLocaleString("en-IN", {
        month: "short",
      }),
      sales: 0,
    }));

    invoices.forEach((invoice) => {
      const date = new Date(invoice.created_at);
      if (Number.isNaN(date.getTime()) || date.getFullYear() !== selectedYear) {
        return;
      }
      monthlySales[date.getMonth()].sales += Number(invoice.total_amount || 0);
    });

    return monthlySales;
  }, [invoices, selectedYear]);

  const lowStockProducts = products
    .filter(
      (product) =>
        Number(product.stock_quantity ?? product.quantity ?? 0) <=
        Number(product.min_stock_level ?? product.min_stock ?? 0),
    )
    .slice(0, 4);

  const recentInvoices = invoices.slice(0, 5);

  return (
    <div className="dashboard-page">
      <div className="dashboard-overview-header">
        <div>
          <h2>Business Overview</h2>
          <p>Track and manage your business performance.</p>
        </div>
        <button
          className="primary-button dashboard-new-sale"
          onClick={onCreateSale}
          type="button"
        >
          <Plus size={16} />
          Create New Sale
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
          title="Total Revenue"
          value={formatCurrency(revenue)}
          subtitle="Gross billed revenue"
          icon={<IndianRupee size={19} />}
          color="blue"
          loading={loading}
        />
        <StatCard
          title="Total Products"
          value={stats.total_products ?? 0}
          subtitle="Products in inventory"
          icon={<Package size={19} />}
          color="purple"
          loading={loading}
        />
        <StatCard
          title="Total Sales"
          value={salesCount}
          subtitle="Invoices recorded"
          icon={<ShoppingCart size={19} />}
          color="green"
          loading={loading}
        />
        <StatCard
          title="Net Profit"
          value={formatCurrency(netProfit)}
          subtitle="After costs and expenses"
          icon={<TrendingUp size={19} />}
          color="orange"
          loading={loading}
        />
      </div>

      <div className="analytics-grid">
        <SalesChart
          data={chartData}
          year={selectedYear}
          years={availableYears}
          onYearChange={(year) => setSelectedYear(Number(year))}
        />

        <section className="stock-card low-stock-alert-card">
          <div className="section-heading">
            <div>
              <h3>Low Stock Alert</h3>
              <p>Products that need restocking</p>
            </div>
            <CircleAlert size={18} className="low-stock-alert-icon" />
          </div>

          {loading ? (
            <p className="empty-state">Checking inventory...</p>
          ) : lowStockProducts.length === 0 ? (
            <p className="success-state">All products have sufficient stock.</p>
          ) : (
            lowStockProducts.map((product) => {
              const quantity = Number(
                product.stock_quantity ?? product.quantity ?? 0,
              );
              const minimum = Number(
                product.min_stock_level ?? product.min_stock ?? 0,
              );
              return (
                <div className="stock-item" key={product.id}>
                  <div>
                    <strong>
                      {product.name || product.product_name || "Product"}
                    </strong>
                    <p>Minimum: {minimum} units</p>
                  </div>
                  <span>
                    {quantity} {quantity === 1 ? "Unit" : "Units"}
                  </span>
                </div>
              );
            })
          )}

          <button
            className="view-button"
            onClick={onViewProducts}
            type="button"
          >
            View All Products <ArrowUpRight size={14} />
          </button>
        </section>
      </div>

      <section className="transactions-card">
        <div className="section-heading">
          <div>
            <h3>Recent Transactions</h3>
            <p>Your latest sales and billing activity</p>
          </div>
          <button
            className="view-button"
            onClick={onViewInvoices}
            type="button"
          >
            View All <ArrowUpRight size={14} />
          </button>
        </div>

        {loading ? (
          <p className="empty-state">Loading recent transactions...</p>
        ) : recentInvoices.length === 0 ? (
          <p className="empty-state">No sales have been recorded yet.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Invoice ID</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.map((invoice) => {
                  const status = invoice.payment_status || "Pending";
                  const isPaid = status.toLowerCase() === "paid";
                  return (
                    <tr key={invoice.id}>
                      <td>INV-{invoice.id}</td>
                      <td>{invoice.customer_name || "Walk-in Customer"}</td>
                      <td>{formatDate(invoice.created_at)}</td>
                      <td>{formatCurrency(invoice.total_amount)}</td>
                      <td>
                        <span className={`badge ${isPaid ? "paid" : "pending"}`}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ai-assistant-card">
        <div className="ai-assistant-header">
          <div>
            <span className="ai-badge">SmartBiz AI Assistant</span>
            <h3>Business Insights & Recommendations</h3>
          </div>
          <span className="ai-subtext">
            Analysis of sales, profit margins and stock
          </span>
        </div>
        {loading ? (
          <p className="empty-state">Analyzing business data...</p>
        ) : insights.length === 0 ? (
          <p className="empty-state">
            Add products and create invoices to see business insights.
          </p>
        ) : (
          <div className="ai-insights-grid">
            {insights.map((item, index) => (
              <div
                key={`${item.title || item.category || "insight"}-${index}`}
                className={`ai-insight-item ai-${item.type || "info"}`}
              >
                <span className="ai-category">{item.category}</span>
                <h4>{item.title}</h4>
                <p>{item.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="stock-card">
        <div className="section-heading">
          <div>
            <h3>Expiry & Batch Alerts</h3>
            <p>
              Expired: {expiryData.expired_count || 0} | Urgent (≤7 days):{" "}
              {expiryData.urgent_count || 0} | At-risk stock value:{" "}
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
            No expired or near-expiry products in the next 30 days.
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
                    <td>
                      <strong>{item.name}</strong>
                    </td>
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
      </section>
    </div>
  );
}
