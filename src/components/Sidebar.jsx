import {
  LayoutDashboard,
  Package,
  Boxes,
  Users,
  BookOpen,
  ShoppingCart,
  FileText,
  BarChart3,
  Truck,
  Settings,
  LogOut,
  Store
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Products", icon: Package },
  { name: "Categories", icon: Boxes },
  { name: "Customers", icon: Users },
  { name: "Smart Khata", icon: BookOpen },
  { name: "Billing", icon: ShoppingCart },
  { name: "Invoices", icon: FileText },
  { name: "Inventory", icon: Boxes },
  { name: "Suppliers", icon: Truck },
  { name: "Reports", icon: BarChart3 }
];

function Sidebar({ activePage, setActivePage }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Store size={25} />
        </div>

        <div>
          <h2>SmartBiz</h2>
          <span>Business Manager</span>
        </div>
      </div>

      <div className="menu-label">MAIN MENU</div>

      <nav className="sidebar-menu">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              type="button"
              key={item.name}
              className={`menu-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => setActivePage(item.name)}
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <button
          type="button"
          className="menu-item"
          onClick={() => setActivePage("Settings")}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>

        <button
          type="button"
          className="menu-item logout"
          onClick={() => setActivePage("Logout")}
        >
          <LogOut size={19} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;