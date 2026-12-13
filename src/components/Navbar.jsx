import { Search, Bell, UserCircle, Menu } from "lucide-react";

function Navbar() {
  return (
    <header className="navbar">
      <div className="navbar-left">
        <button className="mobile-menu">
          <Menu size={22} />
        </button>
        <div>
          <h3>Dashboard</h3>
          <p>Welcome back! Here's your business overview.</p>
        </div>
      </div>

      <div className="navbar-right">
        <div className="search-box">
          <Search size={18} />
          <input type="text" placeholder="Search anything..." />
        </div>

        <button className="notification">
          <Bell size={20} />
          <span></span>
        </button>

        <div className="profile">
          <UserCircle size={35} />
          <div>
            <strong>Admin</strong>
            <small>Store Owner</small>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;