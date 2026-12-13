const DB_NAME = "smartbiz_offline_db";
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("products_cache")) {
        db.createObjectStore("products_cache", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("customers_cache")) {
        db.createObjectStore("customers_cache", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("offline_invoices")) {
        db.createObjectStore("offline_invoices", {
          keyPath: "offline_id",
          autoIncrement: true
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Cache latest products & customers whenever online
export async function cacheCatalogData(products = [], customers = []) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["products_cache", "customers_cache"], "readwrite");
    const prodStore = tx.objectStore("products_cache");
    const custStore = tx.objectStore("customers_cache");

    prodStore.clear();
    products.forEach((p) => prodStore.put(p));

    custStore.clear();
    customers.forEach((c) => custStore.put(c));

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCachedCatalogData() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["products_cache", "customers_cache"], "readonly");
    const prodReq = tx.objectStore("products_cache").getAll();
    const custReq = tx.objectStore("customers_cache").getAll();

    tx.oncomplete = () =>
      resolve({
        products: prodReq.result || [],
        customers: custReq.result || []
      });
    tx.onerror = () => reject(tx.error);
  });
}

// Decrement cached stock locally so offline bills cannot oversell
export async function deductCachedStock(cartItems) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("products_cache", "readwrite");
    const store = tx.objectStore("products_cache");

    cartItems.forEach((item) => {
      const getReq = store.get(item.product_id);
      getReq.onsuccess = () => {
        const prod = getReq.result;
        if (prod) {
          const currentQty = Number(prod.stock ?? prod.quantity ?? 0);
          const nextQty = Math.max(0, currentQty - Number(item.quantity));
          prod.stock = nextQty;
          prod.quantity = nextQty;
          store.put(prod);
        }
      };
    });

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

// Queue an invoice while offline
export async function queueOfflineInvoice(invoicePayload) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("offline_invoices", "readwrite");
    const store = tx.objectStore("offline_invoices");
    const record = {
      ...invoicePayload,
      queued_at: new Date().toISOString()
    };
    const req = store.add(record);
    req.onsuccess = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getQueuedInvoices() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("offline_invoices", "readonly");
    const req = tx.objectStore("offline_invoices").getAll();
    req.onsuccess = () => resolve(req.result || []);
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeQueuedInvoice(offlineId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("offline_invoices", "readwrite");
    tx.objectStore("offline_invoices").delete(offlineId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

// Sync all pending offline invoices to Render backend
export async function syncOfflineInvoices(createInvoiceFn) {
  if (!navigator.onLine) return { synced: 0, failed: 0 };

  const queued = await getQueuedInvoices();
  let synced = 0;
  let failed = 0;

  for (const inv of queued) {
    const { offline_id, queued_at, ...apiPayload } = inv;
    try {
      await createInvoiceFn(apiPayload);
      await removeQueuedInvoice(offline_id);
      synced += 1;
    } catch (err) {
      // Stop early if network dropped again mid-sync
      if (!err.response) {
        failed += 1;
        break;
      }
      failed += 1;
    }
  }

  return { synced, failed };
}