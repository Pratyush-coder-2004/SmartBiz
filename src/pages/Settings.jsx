import { useEffect, useState } from "react";
import {
  getSettings,
  updateSettings,
  getAllUsers,
  updateUserRole,
  deleteUser
} from "../services/api";

function Settings() {
  const currentUser = (() => {
    try {
      const saved = localStorage.getItem("smartbiz_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  })();

  const [form, setForm] = useState({
    business_name: "SmartBiz",
    tagline: "Business Management System",
    phone: "",
    email: "",
    address: "",
    tax_number: "",
    default_tax_rate: 0,
    invoice_footer: "Thank you for your business!"
  });

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await getSettings();
      if (res.data?.data) {
        setForm({
          business_name: res.data.data.business_name || "SmartBiz",
          tagline: res.data.data.tagline || "",
          phone: res.data.data.phone || "",
          email: res.data.data.email || "",
          address: res.data.data.address || "",
          tax_number: res.data.data.tax_number || "",
          default_tax_rate: res.data.data.default_tax_rate ?? 0,
          invoice_footer: res.data.data.invoice_footer || ""
        });
      }
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load business settings.");
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      setUsersLoading(true);
      const res = await getAllUsers();
      setUsers(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load users.");
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    loadUsers();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.business_name.trim()) {
      setError("Business name is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      await updateSettings({
        ...form,
        default_tax_rate: Number(form.default_tax_rate || 0)
      });

      setMessage("Business settings saved successfully!");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    if (currentUser && String(currentUser.id) === String(userId)) {
      setError("You cannot change your own active role.");
      return;
    }

    try {
      setUpdatingUserId(userId);
      setError("");
      setMessage("");
      await updateUserRole(userId, newRole);
      setMessage(`User role updated to ${newRole}.`);
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update user role.");
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    if (currentUser && String(currentUser.id) === String(userId)) {
      setError("You cannot delete your own logged-in account.");
      return;
    }

    if (!window.confirm(`Are you sure you want to delete user "${userName}"?`)) {
      return;
    }

    try {
      setError("");
      setMessage("");
      await deleteUser(userId);
      setMessage("User account deleted successfully.");
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete user.");
    }
  };

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Business Settings</h2>
          <p>Configure your store profile, tax registration, and user access roles.</p>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="product-success">{message}</div>}

      <div className="product-form-card">
        <div className="section-heading">
          <h3>Store & Invoice Configuration</h3>
        </div>

        {loading ? (
          <div className="empty-state">Loading settings...</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="product-form-grid">
              <div className="product-field">
                <label>Business / Store Name *</label>
                <input
                  name="business_name"
                  value={form.business_name}
                  onChange={handleChange}
                  placeholder="Enter business name"
                  required
                />
              </div>

              <div className="product-field">
                <label>Business Tagline</label>
                <input
                  name="tagline"
                  value={form.tagline}
                  onChange={handleChange}
                  placeholder="e.g., Retail & Wholesale Store"
                />
              </div>

              <div className="product-field">
                <label>Phone Number</label>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="Enter store phone number"
                />
              </div>

              <div className="product-field">
                <label>Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="Enter store email"
                />
              </div>

              <div className="product-field">
                <label>GST / Tax Registration Number</label>
                <input
                  name="tax_number"
                  value={form.tax_number}
                  onChange={handleChange}
                  placeholder="e.g., 19AAAAA0000A1Z5"
                />
              </div>

              <div className="product-field">
                <label>Default Tax Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  name="default_tax_rate"
                  value={form.default_tax_rate}
                  onChange={handleChange}
                />
              </div>

              <div className="product-field">
                <label>Store Address</label>
                <input
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Enter full store address"
                />
              </div>

              <div className="product-field">
                <label>Invoice Footer Message</label>
                <input
                  name="invoice_footer"
                  value={form.invoice_footer}
                  onChange={handleChange}
                  placeholder="Thank you for your business!"
                />
              </div>
            </div>

            <div className="product-form-actions">
              <button className="primary-button" type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="product-list-card">
        <div className="section-heading">
          <h3>User Management & Roles</h3>
          <div className="customer-count">
            Total Users: <strong>{users.length}</strong>
          </div>
        </div>

        {usersLoading ? (
          <div className="empty-state">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="empty-state">No registered users found.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Current Role</th>
                  <th>Change Role</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf =
                    currentUser && String(currentUser.id) === String(u.id);
                  const normalizedRole =
                    u.role === "Administrator" || u.role === "Business Owner"
                      ? "Administrator"
                      : "Staff";

                  return (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td>
                        {u.name} {isSelf && <strong>(You)</strong>}
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <span
                          className={
                            normalizedRole === "Administrator"
                              ? "badge-ok"
                              : "badge-staff"
                          }
                        >
                          {normalizedRole}
                        </span>
                      </td>
                      <td>
                        <select
                          className="role-select"
                          value={normalizedRole}
                          disabled={isSelf || updatingUserId === u.id}
                          onChange={(e) =>
                            handleRoleChange(u.id, e.target.value)
                          }
                        >
                          <option value="Administrator">Administrator</option>
                          <option value="Staff">Staff</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="delete-button"
                          disabled={isSelf}
                          onClick={() => handleDeleteUser(u.id, u.name)}
                        >
                          Delete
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
    </div>
  );
}

export default Settings;