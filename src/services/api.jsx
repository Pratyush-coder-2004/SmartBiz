
import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV
      ? "http://127.0.0.1:5000/api"
      : "https://smartbiz-backend-8c39.onrender.com/api"),

  headers: {
    "Content-Type": "application/json",
  },

  timeout: 60000,
});

api.interceptors.request.use((config) => {
  try {
    const saved = localStorage.getItem("smartbiz_user");
    if (saved) {
      const user = JSON.parse(saved);
      if (user?.business_id) {
        config.headers["X-Business-Id"] = user.business_id;
      }
    }
  } catch {
    // ignore parse error
  }
  return config;
});

// Product APIs
export const getProducts = () =>
  api.get("/products");

export const addProduct = (product) =>
  api.post("/products", product);

export const updateProduct = (id, product) =>
  api.put(`/products/${id}`, product);

export const deleteProduct = (id) =>
  api.delete(`/products/${id}`);

// Category APIs
export const getCategories = () =>
  api.get("/categories");

export const addCategory = (category) =>
  api.post("/categories", category);

// Customer APIs

export const getCustomers = () => api.get("/customers");

export const addCustomer = (customer) =>
  api.post("/customers", customer);

export const updateCustomer = (id, customer) =>
  api.put(`/customers/${id}`, customer);

export const deleteCustomer = (id) =>
  api.delete(`/customers/${id}`);


// Dashboard API
export const getDashboard = () =>
  api.get("/dashboard");

// Health API
export const checkBackend = () =>
  api.get("/health");

export const updateCategory = (id, category) =>
  api.put(`/categories/${id}`, category);

export const deleteCategory = (id) =>
  api.delete(`/categories/${id}`);

export const getInventory = () => api.get("/inventory");

export const updateInventoryStock = (id, stockData) =>
  api.put(`/inventory/${id}`, stockData);

export const getInvoices = () => api.get("/invoices");

export const getInvoiceDetails = (id) => api.get(`/invoices/${id}`);

export const createInvoice = (invoiceData) =>
  api.post("/invoices", invoiceData);

export const getSuppliers = () => api.get("/suppliers");

export const addSupplier = (supplier) =>
  api.post("/suppliers", supplier);

export const updateSupplier = (id, supplier) =>
  api.put(`/suppliers/${id}`, supplier);

export const deleteSupplier = (id) =>
  api.delete(`/suppliers/${id}`);

export const getReportsSummary = (params = {}) =>
  api.get("/reports/summary", { params });

export const getSettings = () => api.get("/settings");

export const updateSettings = (settingsData) =>
  api.put("/settings", settingsData);

export const registerUser = (userData) => api.post("/register", userData);

export const loginUser = (credentials) => api.post("/login", credentials);

export const getAllUsers = () => api.get("/users");

export const updateUserRole = (id, role) =>
  api.put(`/users/${id}/role`, { role });

export const deleteUser = (id) => api.delete(`/users/${id}`);

export const getAiInsights = () => api.get("/ai-insights");

// Smart Khata APIs
export const getKhataSummary = () => api.get("/khata");

export const getCustomerKhataLedger = (customerId) =>
  api.get(`/khata/${customerId}`);

export const recordKhataTransaction = (payload) =>
  api.post("/khata/transactions", payload);

// Expiry Alerts & Profit/Loss APIs
export const getExpiryAlerts = () => api.get("/expiry-alerts");

export const getProfitLoss = (params = {}) =>
  api.get("/profit-loss", { params });

export const getExpenses = () => api.get("/expenses");

export const addExpense = (expense) => api.post("/expenses", expense);

export const deleteExpense = (id) => api.delete(`/expenses/${id}`);

export default api;
