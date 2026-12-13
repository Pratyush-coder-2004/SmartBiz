
import { useEffect, useState } from "react";
import {
  getCustomers,
  addCustomer,
  updateCustomer,
  deleteCustomer
} from "../services/api";

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: ""
  });

  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadCustomers = async () => {
    try {
      setLoading(true);
      const response = await getCustomers();
      setCustomers(response.data.data || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load customers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const resetForm = () => {
    setForm({ name: "", phone: "", email: "", address: "" });
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name.trim()) {
      setError("Customer name is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      if (editingId) {
        await updateCustomer(editingId, form);
        setMessage("Customer updated successfully.");
      } else {
        await addCustomer(form);
        setMessage("Customer added successfully.");
      }

      resetForm();
      await loadCustomers();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save customer.");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (customer) => {
    setForm({
      name: customer.name || customer.customer_name || "",
      phone: customer.phone || "",
      email: customer.email || "",
      address: customer.address || ""
    });

    setEditingId(customer.id);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this customer?")) {
      return;
    }

    try {
      setError("");
      setMessage("");
      await deleteCustomer(id);
      setMessage("Customer deleted successfully.");
      await loadCustomers();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete customer.");
    }
  };

  const filteredCustomers = customers.filter((customer) => {
    const text = search.toLowerCase();

    return (
      (customer.name || customer.customer_name || "").toLowerCase().includes(text) ||
      (customer.phone || "").toLowerCase().includes(text) ||
      (customer.email || "").toLowerCase().includes(text)
    );
  });

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Customer Management</h2>
          <p>Manage your business customers and contact details.</p>
        </div>
        <div className="customer-count">
          Total Customers: <strong>{customers.length}</strong>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="product-success">{message}</div>}

      <div className="product-form-card">
        <div className="section-heading">
          <h3>{editingId ? "Edit Customer" : "Add New Customer"}</h3>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="product-form-grid">
            <div className="product-field">
              <label>Customer Name *</label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter customer name"
                required
              />
            </div>

            <div className="product-field">
              <label>Phone Number</label>
              <input
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="Enter phone number"
              />
            </div>

            <div className="product-field">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="Enter email address"
              />
            </div>

            <div className="product-field">
              <label>Address</label>
              <input
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="Enter customer address"
              />
            </div>
          </div>

          <div className="product-form-actions">
            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update Customer" : "Add Customer"}
            </button>

            {editingId && (
              <button
                className="secondary-button"
                type="button"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="product-list-card">
        <div className="section-heading">
          <h3>Customer List</h3>
          <input
            className="customer-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone or email..."
          />
        </div>

        {loading ? (
          <div className="empty-state">Loading customers...</div>
        ) : filteredCustomers.length === 0 ? (
          <div className="empty-state">
            {search ? "No matching customers found." : "No customers added yet."}
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Address</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id}>
                    <td>{customer.id}</td>
                    <td>{customer.name || customer.customer_name}</td>
                    <td>{customer.phone || "—"}</td>
                    <td>{customer.email || "—"}</td>
                    <td>{customer.address || "—"}</td>
                    <td>
                      <div className="product-actions">
                        <button
                          className="edit-button"
                          onClick={() => handleEdit(customer)}
                        >
                          Edit
                        </button>
                        <button
                          className="delete-button"
                          onClick={() => handleDelete(customer.id)}
                        >
                          Delete
                        </button>
                      </div>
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

export default Customers;
