
import React, { useEffect, useState, useCallback } from "react";
import {
  getProducts,
  addProduct,
  updateProduct,
  deleteProduct,
  getCategories
} from "../services/api";

const initialForm = {
  name: "",
  barcode: "",
  category_id: "",
  purchase_price: "",
  selling_price: "",
  stock_quantity: 0,
  min_stock_level: 5,
  gst_rate: 0,
  expiry_date: ""
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [productResponse, categoryResponse] = await Promise.all([
        getProducts(),
        getCategories()
      ]);

      setProducts(productResponse.data.data || []);
      setCategories(categoryResponse.data.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load products"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (
      !form.name.trim() ||
      form.purchase_price === "" ||
      form.selling_price === ""
    ) {
      setError("Product name and both prices are required.");
      return;
    }

    const productData = {
      name: form.name.trim(),
      barcode: form.barcode.trim() || null,
      category_id: form.category_id
        ? Number(form.category_id)
        : null,
      purchase_price: Number(form.purchase_price),
      selling_price: Number(form.selling_price),
      stock_quantity: Number(form.stock_quantity),
      min_stock_level: Number(form.min_stock_level),
      gst_rate: Number(form.gst_rate),
      expiry_date: form.expiry_date || null
    };

    if (
      productData.purchase_price < 0 ||
      productData.selling_price < 0 ||
      productData.stock_quantity < 0 ||
      productData.min_stock_level < 0 ||
      productData.gst_rate < 0
    ) {
      setError("Numeric values cannot be negative.");
      return;
    }

    try {
      setSaving(true);

      if (editingId) {
        await updateProduct(editingId, productData);
        setMessage("Product updated successfully.");
      } else {
        await addProduct(productData);
        setMessage("Product added successfully.");
      }

      resetForm();
      await loadProducts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to save product"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (product) => {
    setEditingId(product.id);

    setForm({
      name: product.name || product.product_name || "",
      barcode: product.barcode || "",
      category_id: product.category_id
        ? String(product.category_id)
        : "",
      purchase_price: product.purchase_price ?? "",
      selling_price: product.selling_price ?? "",
      stock_quantity: product.stock_quantity ?? product.quantity ?? 0,
      min_stock_level: product.min_stock_level ?? product.min_stock ?? 5,
      gst_rate: product.gst_rate ?? 0,
      expiry_date: product.expiry_date || ""
    });

    setMessage("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this product?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      await deleteProduct(id);

      setMessage("Product deleted successfully.");
      await loadProducts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to delete product"
      );
    }
  };

  const filteredProducts = products.filter((product) => {
    const productName = (
      product.name || product.product_name || ""
    ).toLowerCase();

    const barcode = (product.barcode || "").toLowerCase();

    const matchesSearch =
      productName.includes(search.toLowerCase()) ||
      barcode.includes(search.toLowerCase());

    const matchesCategory =
      !categoryFilter ||
      String(product.category_id) === categoryFilter;

    return matchesSearch && matchesCategory;
  });

  const currency = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR"
    }).format(Number(value || 0));

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Product Management</h2>
          <p>Add, manage and monitor your business products.</p>
        </div>

        <button
          className="primary-button"
          onClick={loadProducts}
          disabled={loading}
        >
          {loading ? "Loading..." : "↻ Refresh"}
        </button>
      </div>

      {error && (
        <div className="dashboard-error">
          <strong>Error</strong>
          <p>{error}</p>
        </div>
      )}

      {message && (
        <div className="product-success">
          {message}
        </div>
      )}

      <div className="product-form-card">
        <div className="section-heading">
          <div>
            <h3>{editingId ? "Edit Product" : "Add New Product"}</h3>
            <p>Enter the product information below.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="product-form-grid">
            <div className="product-field">
              <label>Product Name *</label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter product name"
                required
              />
            </div>

            <div className="product-field">
              <label>Barcode / SKU</label>
              <input
                name="barcode"
                value={form.barcode}
                onChange={handleChange}
                placeholder="Enter barcode"
              />
            </div>

            <div className="product-field">
              <label>Category</label>
              <select
                name="category_id"
                value={form.category_id}
                onChange={handleChange}
              >
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name || category.category_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="product-field">
              <label>Purchase Price (₹) *</label>
              <input
                type="number"
                name="purchase_price"
                min="0"
                step="0.01"
                value={form.purchase_price}
                onChange={handleChange}
                placeholder="0.00"
                required
              />
            </div>

            <div className="product-field">
              <label>Selling Price (₹) *</label>
              <input
                type="number"
                name="selling_price"
                min="0"
                step="0.01"
                value={form.selling_price}
                onChange={handleChange}
                placeholder="0.00"
                required
              />
            </div>

            <div className="product-field">
              <label>Stock Quantity</label>
              <input
                type="number"
                name="stock_quantity"
                min="0"
                value={form.stock_quantity}
                onChange={handleChange}
              />
            </div>

            <div className="product-field">
              <label>Minimum Stock</label>
              <input
                type="number"
                name="min_stock_level"
                min="0"
                value={form.min_stock_level}
                onChange={handleChange}
              />
            </div>

            <div className="product-field">
              <label>GST Rate (%)</label>
              <input
                type="number"
                name="gst_rate"
                min="0"
                step="0.01"
                value={form.gst_rate}
                onChange={handleChange}
              />
            </div>

            <div className="product-field">
              <label>Expiry Date</label>
              <input
                type="date"
                name="expiry_date"
                value={form.expiry_date}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="product-form-actions">
            {editingId && (
              <button
                type="button"
                className="secondary-button"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}

            <button
              type="submit"
              className="primary-button"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                ? "Update Product"
                : "Add Product"}
            </button>
          </div>
        </form>
      </div>

      <div className="product-list-card">
        <div className="section-heading">
          <div>
            <h3>All Products</h3>
            <p>{filteredProducts.length} products found</p>
          </div>
        </div>

        <div className="product-filters">
          <input
            type="search"
            placeholder="Search product or barcode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name || category.category_name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="empty-state">Loading products...</p>
        ) : filteredProducts.length === 0 ? (
          <p className="empty-state">
            No products found. Add your first product above.
          </p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Barcode</th>
                  <th>Purchase Price</th>
                  <th>Selling Price</th>
                  <th>Stock</th>
                  <th>GST</th>
                  <th>Expiry Date</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <strong>
                        {product.name || product.product_name}
                      </strong>
                    </td>

                    <td>{product.barcode || "-"}</td>

                    <td>{currency(product.purchase_price)}</td>

                    <td>{currency(product.selling_price)}</td>

                    <td>
                      {product.stock_quantity ?? product.quantity ?? 0}
                    </td>

                    <td>{product.gst_rate || 0}%</td>

                    <td>{product.expiry_date || "-"}</td>

                    <td>
                      <div className="product-actions">
                        <button
                          type="button"
                          className="edit-button"
                          onClick={() => handleEdit(product)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="delete-button"
                          onClick={() => handleDelete(product.id)}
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
