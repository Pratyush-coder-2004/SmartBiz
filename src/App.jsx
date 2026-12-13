import { useState } from "react";
import "./App.css";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Categories from "./pages/Categories";
import Customers from "./pages/Customers";
import Billing from "./pages/Billing";
import Invoices from "./pages/Invoices";
import Inventory from "./pages/Inventory";
import Suppliers from "./pages/Suppliers";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import SmartKhata from "./pages/SmartKhata";

function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("smartbiz_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [activePage, setActivePage] = useState("Dashboard");

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    const isAdminUser =
      loggedInUser.role === "Administrator" ||
      loggedInUser.role === "Business Owner";
    setActivePage(isAdminUser ? "Dashboard" : "Billing");
  };

  const handleLogout = () => {
    localStorage.removeItem("smartbiz_user");
    setUser(null);
  };

  // Show Login page first if not signed in
  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  const ADMIN_PAGES = [
    "Dashboard",
    "Products",
    "Categories",
    "Customers",
    "Smart Khata",
    "Billing",
    "Invoices",
    "Inventory",
    "Suppliers",
    "Reports",
    "Settings"
  ];

  const STAFF_PAGES = ["Billing", "Customers", "Smart Khata", "Invoices"];

  const isAdmin =
    user.role === "Administrator" || user.role === "Business Owner";

  const allowedPages = isAdmin ? ADMIN_PAGES : STAFF_PAGES;

  const currentPage = allowedPages.includes(activePage)
    ? activePage
    : allowedPages[0];

  const MENU_ICONS = {
    Dashboard: "⊞",
    Products: "📦",
    Categories: "🏷️",
    Customers: "👥",
    "Smart Khata": "📒",
    Billing: "🛒",
    Invoices: "📄",
    Inventory: "📋",
    Suppliers: "🚚",
    Reports: "📊",
    Settings: "⚙️"
  };

  const renderPage = () => {
    switch (currentPage) {
      case "Dashboard":
        return <Dashboard />;
      case "Products":
        return <Products />;
      case "Categories":
        return <Categories />;
      case "Customers":
        return <Customers />;
      case "Smart Khata":
        return <SmartKhata />;
      case "Billing":
        return <Billing />;
      case "Invoices":
        return <Invoices />;
      case "Inventory":
        return <Inventory />;
      case "Suppliers":
        return <Suppliers />;
      case "Reports":
        return <Reports />;
      case "Settings":
        return <Settings />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand-box">
          <div className="brand-icon">SB</div>
          <div>
            <h2>SmartBiz</h2>
            <p>Business Manager</p>
          </div>
        </div>

        <div className="menu-label">MAIN MENU</div>

        <nav className="sidebar-nav">
          {allowedPages.map((page) => (
            <button
              key={page}
              type="button"
              className={`nav-item ${currentPage === page ? "active" : ""}`}
              onClick={() => setActivePage(page)}
            >
              <span>{MENU_ICONS[page]}</span>
              <span>{page}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="nav-item logout-btn"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h3>{currentPage}</h3>
            <p>SmartBiz Business Management System</p>
          </div>
          <div className="user-badge">
            <strong>{user.name}</strong>
            <span>{user.role}</span>
          </div>
        </header>

        <div className="page-container">{renderPage()}</div>
      </main>
    </div>
  );
}

export default App;