import { useState } from "react";
import {
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Search,
  Settings as SettingsIcon,
  ShoppingCart,
  Truck,
  UserCircle,
  Users,
} from "lucide-react";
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
    Dashboard: LayoutDashboard,
    Products: Package,
    Categories: Boxes,
    Customers: Users,
    "Smart Khata": BookOpen,
    Billing: ShoppingCart,
    Invoices: FileText,
    Inventory: Boxes,
    Suppliers: Truck,
    Reports: BarChart3,
    Settings: SettingsIcon
  };

  const renderPage = () => {
    switch (currentPage) {
      case "Dashboard":
        return (
          <Dashboard
            onCreateSale={() => setActivePage("Billing")}
            onViewInvoices={() => setActivePage("Invoices")}
            onViewProducts={() => setActivePage("Products")}
          />
        );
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
          <div className="brand-icon">
            <img src="/smartbiz-logo.jpg" alt="SmartBiz logo" />
          </div>
          <div>
            <h2>SmartBiz</h2>
            <p>Business Manager</p>
          </div>
        </div>

        <div className="menu-label">MAIN MENU</div>

        <nav className="sidebar-nav">
          {allowedPages.filter((page) => page !== "Settings").map((page) => {
            const Icon = MENU_ICONS[page];
            return (
            <button
              key={page}
              type="button"
              className={`nav-item ${currentPage === page ? "active" : ""}`}
              onClick={() => setActivePage(page)}
            >
              <Icon size={17} />
              <span>{page}</span>
            </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {isAdmin && (
            <button
              type="button"
              className={`nav-item ${currentPage === "Settings" ? "active" : ""}`}
              onClick={() => setActivePage("Settings")}
            >
              <SettingsIcon size={17} />
              <span>Settings</span>
            </button>
          )}
          <button
            type="button"
            className="nav-item logout-btn"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h3>{currentPage}</h3>
            <p>
              {currentPage === "Dashboard"
                ? "Welcome back! Here's your business overview."
                : "SmartBiz Business Management System"}
            </p>
          </div>
          <div className="topbar-actions">
            <label className="topbar-search">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Search anything..." aria-label="Search" />
            </label>
            <button className="topbar-notifications" type="button" aria-label="Notifications">
              <Bell size={18} />
              <span />
            </button>
            <div className="topbar-user">
              <UserCircle size={32} />
              <div>
                <strong>{user.name}</strong>
                <span>{user.role}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="page-container">{renderPage()}</div>
      </main>
    </div>
  );
}

export default App;