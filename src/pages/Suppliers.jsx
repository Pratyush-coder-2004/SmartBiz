import { useEffect, useState } from "react";
import {
  getSuppliers,
  addSupplier,
  updateSupplier,
  deleteSupplier
} from "../services/api";

function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState({
    name: "",
    contact_person: "",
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

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const response = await getSuppliers();
      setSuppliers(response.data.data || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load suppliers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const resetForm = () => {
    setForm({
      name: "",
      contact_person: "",
      phone: "",
      email: "",
      address: ""
    });
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name.trim()) {
      setError("Supplier name is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      if (editingId) {
        await updateSupplier(editingId, form);
        setMessage("Supplier updated successfully.");
      } else {
        await addSupplier(form);
        setMessage("Supplier added successfully.");
      }

      resetForm();
      await loadSuppliers();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save supplier.");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (supplier) => {
    setForm({
      name: supplier.name || supplier.supplier_name || "",
      contact_person: supplier.contact_person || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || ""
    });

    setEditingId(supplier.id);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this supplier?")) {
      return;
    }

    try {
      setError("");
      setMessage("");
      await deleteSupplier(id);
      setMessage("Supplier deleted successfully.");
      await loadSuppliers();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete supplier.");
    }
  };

  const filteredSuppliers = suppliers.filter((supplier) => {
    const text = search.toLowerCase();
    return (
      (supplier.name || supplier.supplier_name || "").toLowerCase().includes(text) ||
      (supplier.contact_person || "").toLowerCase().includes(text) ||
      (supplier.phone || "").toLowerCase().includes(text) ||
      (supplier.email || "").toLowerCase().includes(text)
    );
  });

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Suppliers Management</h2>
          <p>Manage product vendors, wholesalers, and supplier contacts.</p>
        </div>
        <div className="customer-count">
          Total Suppliers: <strong>{suppliers.length}</strong>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="product-success">{message}</div>}

      <div className="product-form-card">
        <div className="section-heading">
          <h3>{editingId ? "Edit Supplier" : "Add New Supplier"}</h3>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="product-form-grid">
            <div className="product-field">
              <label>Supplier / Company Name *</label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter supplier or company name"
                required
              />
            </div>

            <div className="product-field">
              <label>Contact Person</label>
              <input
                name="contact_person"
                value={form.contact_person}
                onChange={handleChange}
                placeholder="Enter contact person name"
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
                placeholder="Enter supplier address"
              />
            </div>
          </div>

          <div className="product-form-actions">
            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update Supplier" : "Add Supplier"}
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
          <h3>Supplier List</h3>
          <input
            className="customer-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company, contact, phone..."
          />
        </div>

        {loading ? (
          <div className="empty-state">Loading suppliers...</div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="empty-state">
            {search ? "No matching suppliers found." : "No suppliers added yet."}
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Supplier Name</th>
                  <th>Contact Person</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Address</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredSuppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td>{supplier.id}</td>
                    <td>{supplier.name || supplier.supplier_name}</td>
                    <td>{supplier.contact_person || "—"}</td>
                    <td>{supplier.phone || "—"}</td>
                    <td>{supplier.email || "—"}</td>
                    <td>{supplier.address || "—"}</td>
                    <td>
                      <div className="product-actions">
                        <button
                          className="edit-button"
                          onClick={() => handleEdit(supplier)}
                        >
                          Edit
                        </button>
                        <button
                          className="delete-button"
                          onClick={() => handleDelete(supplier.id)}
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

export default Suppliers;