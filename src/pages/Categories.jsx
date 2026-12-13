
import React, { useEffect, useState, useCallback } from "react";
import {
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory
} from "../services/api";

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getCategories();
      setCategories(response.data.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load categories"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const resetForm = () => {
    setName("");
    setDescription("");
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!name.trim()) {
      setError("Category name is required.");
      return;
    }

    try {
      setSaving(true);

      const categoryData = {
        name: name.trim(),
        description: description.trim() || null
      };

      if (editingId) {
        await updateCategory(editingId, categoryData);
        setMessage("Category updated successfully.");
      } else {
        await addCategory(categoryData);
        setMessage("Category added successfully.");
      }

      resetForm();
      await loadCategories();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to save category"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (category) => {
    setEditingId(category.id);
    setName(category.name || category.category_name || "");
    setDescription(category.description || "");
    setMessage("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this category?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      await deleteCategory(id);
      setMessage("Category deleted successfully.");
      await loadCategories();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to delete category"
      );
    }
  };

  const filteredCategories = categories.filter((category) =>
    (category.name || category.category_name || "")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Category Management</h2>
          <p>Organize and manage your product categories.</p>
        </div>

        <button
          className="primary-button"
          onClick={loadCategories}
          disabled={loading}
        >
          ↻ Refresh
        </button>
      </div>

      {error && (
        <div className="dashboard-error">{error}</div>
      )}

      {message && (
        <div className="product-success">{message}</div>
      )}

      <div className="product-form-card">
        <div className="section-heading">
          <div>
            <h3>{editingId ? "Edit Category" : "Add New Category"}</h3>
            <p>Enter category details.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="product-form-grid">
            <div className="product-field">
              <label>Category Name *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter category name"
                required
              />
            </div>

            <div className="product-field">
              <label>Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Enter description"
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
                ? "Update Category"
                : "Add Category"}
            </button>
          </div>
        </form>
      </div>

      <div className="product-list-card">
        <div className="section-heading">
          <div>
            <h3>All Categories</h3>
            <p>{filteredCategories.length} categories found</p>
          </div>
        </div>

        <div className="product-filters">
          <input
            type="search"
            placeholder="Search categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="empty-state">Loading categories...</p>
        ) : filteredCategories.length === 0 ? (
          <p className="empty-state">
            No categories found. Add your first category.
          </p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Category Name</th>
                  <th>Description</th>
                  <th>Created At</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCategories.map((category) => (
                  <tr key={category.id}>
                    <td>{category.id}</td>
                    <td>
                      <strong>
                        {category.name || category.category_name}
                      </strong>
                    </td>
                    <td>{category.description || "-"}</td>
                    <td>
                      {category.created_at
                        ? new Date(category.created_at).toLocaleDateString("en-IN")
                        : "-"}
                    </td>
                    <td>
                      <div className="product-actions">
                        <button
                          className="edit-button"
                          onClick={() => handleEdit(category)}
                        >
                          Edit
                        </button>

                        <button
                          className="delete-button"
                          onClick={() => handleDelete(category.id)}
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
