import { useEffect, useState } from "react";
import { getInventory, updateInventoryStock } from "../services/api";

function Inventory() {
  const [items, setItems] = useState([]);
  const [edits, setEdits] = useState({});
  const [search, setSearch] = useState("");
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadInventory = async () => {
    try {
      setLoading(true);
      const response = await getInventory();
      const data = response.data.data || [];
      setItems(data);

      const initialEdits = {};
      data.forEach((item) => {
        initialEdits[item.id] = {
          stock: item.stock ?? 0,
          min_stock: item.min_stock ?? 5
        };
      });
      setEdits(initialEdits);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load inventory.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const handleFieldChange = (id, field, value) => {
    setEdits((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value
      }
    }));
  };

  const handleSave = async (id) => {
    const current = edits[id];
    if (!current) return;

    try {
      setSavingId(id);
      setError("");
      setMessage("");

      await updateInventoryStock(id, {
        stock: Number(current.stock),
        min_stock: Number(current.min_stock)
      });

      setMessage("Stock updated successfully.");
      await loadInventory();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update stock.");
    } finally {
      setSavingId(null);
    }
  };

  const lowStockCount = items.filter((item) => item.is_low_stock).length;

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      (item.name || item.product_name || "")
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (item.category || "").toLowerCase().includes(search.toLowerCase());

    if (filterLowStock) {
      return matchesSearch && item.is_low_stock;
    }
    return matchesSearch;
  });

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Inventory Management</h2>
          <p>Monitor stock levels, set minimum thresholds, and update quantities.</p>
        </div>
        <div className="inventory-stats">
          <div className="customer-count">
            Total Items: <strong>{items.length}</strong>
          </div>
          <div className="customer-count low-stock-pill">
            Low Stock: <strong>{lowStockCount}</strong>
          </div>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="product-success">{message}</div>}

      <div className="product-list-card">
        <div className="section-heading">
          <h3>Stock Overview</h3>
          <div className="inventory-controls">
            <label className="low-stock-toggle">
              <input
                type="checkbox"
                checked={filterLowStock}
                onChange={(e) => setFilterLowStock(e.target.checked)}
              />
              Show Low Stock Only
            </label>
            <input
              className="customer-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product or category..."
            />
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading inventory...</div>
        ) : filteredItems.length === 0 ? (
          <div className="empty-state">
            {search || filterLowStock
              ? "No matching inventory items found."
              : "No products available in inventory."}
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Current Stock</th>
                  <th>Min Stock Alert</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredItems.map((item) => {
                  const rowEdit = edits[item.id] || {
                    stock: item.stock,
                    min_stock: item.min_stock
                  };

                  return (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td>{item.name || item.product_name}</td>
                      <td>{item.category || "—"}</td>
                      <td>
                        {item.is_low_stock ? (
                          <span className="badge-low">Low Stock</span>
                        ) : (
                          <span className="badge-ok">In Stock</span>
                        )}
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          className="stock-input"
                          value={rowEdit.stock}
                          onChange={(e) =>
                            handleFieldChange(item.id, "stock", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          className="stock-input"
                          value={rowEdit.min_stock}
                          onChange={(e) =>
                            handleFieldChange(item.id, "min_stock", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <button
                          className="primary-button"
                          disabled={savingId === item.id}
                          onClick={() => handleSave(item.id)}
                        >
                          {savingId === item.id ? "Saving..." : "Update"}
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

export default Inventory;