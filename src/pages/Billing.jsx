import { useEffect, useState, useRef, useCallback } from "react";
import {
  getCustomers,
  addCustomer,
  getProducts,
  createInvoice,
  getSettings
} from "../services/api";
import BarcodeScannerModal from "../components/BarcodeScannerModal";
import {
  cacheCatalogData,
  getCachedCatalogData,
  deductCachedStock,
  queueOfflineInvoice,
  getQueuedInvoices,
  syncOfflineInvoices
} from "../utils/offlineDb";
import { printThermalReceipt } from "../utils/thermalPrint";
import { shareInvoiceOnWhatsApp } from "../utils/whatsappShare";

const NUMBER_WORDS = {
  one: 1, a: 1, an: 1, ek: 1, এক: 1, একটা: 1, একটি: 1,
  two: 2, do: 2, দুই: 2, দুটো: 2, দুটি: 2,
  three: 3, teen: 3, তিন: 3, তিনটে: 3, তিনটি: 3,
  four: 4, char: 4, চার: 4, চারটে: 4,
  five: 5, panch: 5, পাঁচ: 5, পাঁচটা: 5,
  six: 6, chhah: 6, ছয়: 6,
  seven: 7, saat: 7, সাত: 7,
  eight: 8, aath: 8, আট: 8,
  nine: 9, nau: 9, নয়: 9,
  ten: 10, das: 10, দশ: 10
};

function Billing() {
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState({});
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [cart, setCart] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [taxRate, setTaxRate] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paidAmount, setPaidAmount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Quick Add Customer Modal state
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerAddress, setNewCustomerAddress] = useState("");
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Instant post-checkout receipt state (Print & WhatsApp)
  const [lastCreatedInvoice, setLastCreatedInvoice] = useState(null);

  // Offline PWA & Sync state
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // Barcode Scanner state
  const [barcodeInput, setBarcodeInput] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const barcodeFieldRef = useRef(null);

  // Voice Billing state
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const recognitionRef = useRef(null);

  const refreshQueueCount = useCallback(async () => {
    try {
      const queued = await getQueuedInvoices();
      setPendingSyncCount(queued.length);
    } catch {
      setPendingSyncCount(0);
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      if (navigator.onLine) {
        const [custRes, prodRes, settingsRes] = await Promise.all([
          getCustomers(),
          getProducts(),
          getSettings()
        ]);
        const freshCustomers = custRes.data.data || [];
        const freshProducts = prodRes.data.data || [];
        setCustomers(freshCustomers);
        setProducts(freshProducts);
        setSettings(settingsRes.data?.data || {});
        await cacheCatalogData(freshProducts, freshCustomers);
      } else {
        const cached = await getCachedCatalogData();
        setCustomers(cached.customers);
        setProducts(cached.products);
      }
    } catch {
      const cached = await getCachedCatalogData();
      setCustomers(cached.customers);
      setProducts(cached.products);
      if (cached.products.length === 0) {
        setError("Offline mode: no cached products found. Connect once to sync catalog.");
      }
    }
    await refreshQueueCount();
  }, [refreshQueueCount]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-sync queued offline invoices when internet reconnects
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      const { synced } = await syncOfflineInvoices(createInvoice);
      await refreshQueueCount();
      if (synced > 0) {
        setMessage(`Internet restored! Synced ${synced} offline invoice(s) to server.`);
        await loadData();
      }
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [loadData, refreshQueueCount]);

  // Quick Add Customer directly from POS without losing active cart
  const handleQuickAddCustomer = async (e) => {
    e.preventDefault();
    if (!newCustomerName.trim()) {
      setError("Customer name is required.");
      return;
    }

    try {
      setSavingCustomer(true);
      setError("");
      const res = await addCustomer({
        name: newCustomerName.trim(),
        phone: newCustomerPhone.trim(),
        address: newCustomerAddress.trim()
      });

      const createdRecord = Array.isArray(res.data?.data)
        ? res.data.data[0]
        : res.data?.data;

      const custRes = await getCustomers();
      const updatedCustomers = custRes.data?.data || [];
      setCustomers(updatedCustomers);
      await cacheCatalogData(products, updatedCustomers);

      if (createdRecord?.id) {
        setSelectedCustomerId(String(createdRecord.id));
      }

      setMessage(`Customer "${newCustomerName.trim()}" added and selected!`);
      setNewCustomerName("");
      setNewCustomerPhone("");
      setNewCustomerAddress("");
      setCustomerModalOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add customer.");
    } finally {
      setSavingCustomer(false);
    }
  };

  // Shared helper to add a product object + qty to cart with stock validation
  const addProductToCart = useCallback(
    (product, qtyToAdd = 1) => {
      if (!product) return false;
      const availableStock = Number(product.stock ?? product.quantity ?? 0);
      const unitPrice = Number(product.selling_price || product.price || 0);
      const productName = product.name || product.product_name || "Unnamed Product";

      let added = false;
      setCart((prevCart) => {
        const existingItem = prevCart.find((item) => item.product_id === product.id);
        const totalRequested = (existingItem ? existingItem.quantity : 0) + qtyToAdd;

        if (totalRequested > availableStock) {
          setError(`Only ${availableStock} units available for ${productName}.`);
          return prevCart;
        }

        added = true;
        setError("");
        if (existingItem) {
          return prevCart.map((item) =>
            item.product_id === product.id
              ? {
                  ...item,
                  quantity: totalRequested,
                  total: Number((totalRequested * unitPrice).toFixed(2))
                }
              : item
          );
        }
        return [
          ...prevCart,
          {
            product_id: product.id,
            product_name: productName,
            price: unitPrice,
            quantity: qtyToAdd,
            total: Number((qtyToAdd * unitPrice).toFixed(2))
          }
        ];
      });

      return added;
    },
    []
  );

  // Barcode match handler (used by both USB scanner input and Camera modal)
  const handleBarcodeDetected = useCallback(
    (code) => {
      const cleanCode = String(code || "").trim().toLowerCase();
      if (!cleanCode) return;

      const matched = products.find(
        (p) =>
          String(p.barcode || "").trim().toLowerCase() === cleanCode ||
          String(p.sku || "").trim().toLowerCase() === cleanCode
      );

      if (!matched) {
        setError(`No product found with barcode "${code}".`);
        return;
      }

      const ok = addProductToCart(matched, 1);
      if (ok) {
        const pName = matched.name || matched.product_name;
        setMessage(`Scanned & added: ${pName} (+1)`);
      }
      setBarcodeInput("");
    },
    [products, addProductToCart]
  );

  const handleBarcodeKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleBarcodeDetected(barcodeInput);
    }
  };

  // Parse spoken phrase like "add 2 rice and 1 cooking oil" into cart items
  const processVoiceCommand = useCallback(
    (spokenText) => {
      const cleaned = spokenText.toLowerCase().trim();
      setVoiceTranscript(spokenText);

      const clauses = cleaned.split(/\b(?:and|aur)\b|,|এবং|আর/i);
      const matchedSummary = [];

      clauses.forEach((clause) => {
        const trimmed = clause.trim();
        if (!trimmed) return;

        let qty = 1;
        const digitMatch = trimmed.match(/\b(\d+)\b/);
        if (digitMatch) {
          qty = Math.max(1, parseInt(digitMatch[1], 10));
        } else {
          const words = trimmed.split(/\s+/);
          for (const w of words) {
            if (NUMBER_WORDS[w]) {
              qty = NUMBER_WORDS[w];
              break;
            }
          }
        }

        const matchedProduct = products.find((p) => {
          const pName = (p.name || p.product_name || "").toLowerCase().trim();
          return (
            pName &&
            (trimmed.includes(pName) ||
              pName.split(/\s+/).some((tok) => tok.length > 2 && trimmed.includes(tok)))
          );
        });

        if (matchedProduct) {
          const ok = addProductToCart(matchedProduct, qty);
          if (ok) {
            matchedSummary.push(`${qty} × ${matchedProduct.name || matchedProduct.product_name}`);
          }
        }
      });

      if (matchedSummary.length > 0) {
        setMessage(`Voice added: ${matchedSummary.join(", ")} — please verify cart before saving.`);
      } else {
        setError(`Could not match any product in "${spokenText}". Try saying quantity + product name.`);
      }
    },
    [products, addProductToCart]
  );

  const toggleVoiceBilling = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError("Voice Billing is not supported in this browser. Please use Google Chrome or Edge.");
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    setError("");
    setMessage("");
    const recognition = new SpeechRecognition();
    recognition.lang = voiceLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error !== "aborted") {
        setError(`Voice recognition error: ${event.error}`);
      }
    };
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      processVoiceCommand(transcript);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleAddItem = () => {
    setError("");
    if (!selectedProductId) {
      setError("Please select a product.");
      return;
    }

    const product = products.find((p) => String(p.id) === String(selectedProductId));
    if (!product) return;

    const qty = Number(quantity);
    if (qty <= 0) {
      setError("Quantity must be at least 1.");
      return;
    }

    const ok = addProductToCart(product, qty);
    if (ok) {
      setSelectedProductId("");
      setQuantity(1);
    }
  };

  const handleRemoveItem = (productId) => {
    setCart(cart.filter((item) => item.product_id !== productId));
  };

  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const taxAmount = Number(((subtotal * Number(taxRate || 0)) / 100).toFixed(2));
  const discountAmount = Number(discount || 0);
  const grandTotal = Math.max(0, Number((subtotal + taxAmount - discountAmount).toFixed(2)));

  useEffect(() => {
    if (paymentMethod === "Credit / Khata") {
      setPaidAmount(0);
    } else {
      setPaidAmount(grandTotal);
    }
  }, [grandTotal, paymentMethod]);

  const numericPaid = Math.min(grandTotal, Math.max(0, Number(paidAmount || 0)));
  const dueAmount = Math.max(0, Number((grandTotal - numericPaid).toFixed(2)));

  const handleGenerateBill = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      setError("Please add at least one item to the bill.");
      return;
    }

    if (dueAmount > 0 && !selectedCustomerId) {
      setError("Please select a registered customer above to record a Credit / Khata balance.");
      return;
    }

    const chosenCustomer = customers.find(
      (c) => String(c.id) === String(selectedCustomerId)
    );

    const customerName = chosenCustomer
      ? chosenCustomer.name || chosenCustomer.customer_name
      : "Walk-in Customer";

    const invoicePayload = {
      customer_id: chosenCustomer ? chosenCustomer.id : null,
      customer_name: customerName,
      subtotal: Number(subtotal.toFixed(2)),
      tax_amount: taxAmount,
      discount: discountAmount,
      total_amount: grandTotal,
      paid_amount: numericPaid,
      payment_method: paymentMethod,
      items: cart
    };

    const currentItems = [...cart];
    const customerPhone = chosenCustomer?.phone || "";

    const resetForm = () => {
      setCart([]);
      setSelectedCustomerId("");
      setDiscount(0);
      setTaxRate(0);
      setPaymentMethod("Cash");
      setPaidAmount(0);
      setVoiceTranscript("");
    };

    try {
      setSubmitting(true);
      setError("");
      setMessage("");

      if (!navigator.onLine) {
        await queueOfflineInvoice(invoicePayload);
        await deductCachedStock(currentItems);
        setLastCreatedInvoice({
          invoice: {
            ...invoicePayload,
            id: "OFFLINE",
            due_amount: dueAmount,
            payment_status: dueAmount === 0 ? "Paid" : "Partial",
            created_at: new Date().toISOString()
          },
          items: currentItems,
          customerPhone
        });
        resetForm();
        await loadData();
        setMessage("Saved offline! Invoice queued in IndexedDB and will sync automatically when online.");
        return;
      }

      const res = await createInvoice(invoicePayload);
      const savedInvoice = res.data?.data || {
        ...invoicePayload,
        id: Date.now(),
        due_amount: dueAmount,
        payment_status: dueAmount === 0 ? "Paid" : "Partial",
        created_at: new Date().toISOString()
      };

      setLastCreatedInvoice({
        invoice: savedInvoice,
        items: currentItems,
        customerPhone
      });

      setMessage(
        dueAmount > 0
          ? `Invoice #INV-${savedInvoice.id} generated! ₹${dueAmount.toFixed(2)} added to ${customerName}'s Smart Khata.`
          : `Invoice #INV-${savedInvoice.id} generated and stock updated successfully!`
      );
      resetForm();
      await loadData();
    } catch (err) {
      if (!err.response) {
        await queueOfflineInvoice(invoicePayload);
        await deductCachedStock(currentItems);
        setLastCreatedInvoice({
          invoice: {
            ...invoicePayload,
            id: "OFFLINE",
            due_amount: dueAmount,
            payment_status: dueAmount === 0 ? "Paid" : "Partial",
            created_at: new Date().toISOString()
          },
          items: currentItems,
          customerPhone
        });
        resetForm();
        await loadData();
        setMessage("Network unavailable — invoice saved offline and queued for auto-sync.");
      } else {
        setError(err.response?.data?.message || "Failed to generate invoice.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-page">
      <div className="page-title">
        <div>
          <h2>Billing / POS</h2>
          <p>Quick billing with Barcode Scanner, Voice Input, Smart Khata & Offline Sync.</p>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <span
            className="badge"
            style={{
              background: isOnline ? "#dcfce7" : "#fee2e2",
              color: isOnline ? "#15803d" : "#b91c1c",
              padding: "6px 12px"
            }}
          >
            {isOnline ? "● Online" : "● Offline Mode"}
          </span>

          {pendingSyncCount > 0 && (
            <button
              type="button"
              className="primary-button"
              onClick={async () => {
                const { synced } = await syncOfflineInvoices(createInvoice);
                await refreshQueueCount();
                if (synced > 0) {
                  setMessage(`Synced ${synced} queued invoice(s).`);
                  await loadData();
                }
              }}
            >
              ↻ Sync Pending ({pendingSyncCount})
            </button>
          )}
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="product-success">{message}</div>}

      {/* INSTANT PRINT & WHATSAPP RECEIPT BANNER */}
      {lastCreatedInvoice && (
        <div
          style={{
            background: "#f0fdf4",
            border: "1px solid #86efac",
            borderRadius: "12px",
            padding: "16px 20px",
            marginBottom: "18px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px"
          }}
        >
          <div>
            <strong style={{ color: "#15803d", fontSize: "15px" }}>
              ✓ Bill Ready: #INV-{lastCreatedInvoice.invoice.id} —{" "}
              {lastCreatedInvoice.invoice.customer_name} (₹
              {Number(lastCreatedInvoice.invoice.total_amount || 0).toFixed(2)})
            </strong>
            <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#166534" }}>
              Print 80mm thermal receipt or send digital bill directly on WhatsApp.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="primary-button"
              onClick={() =>
                printThermalReceipt({
                  invoice: lastCreatedInvoice.invoice,
                  items: lastCreatedInvoice.items,
                  settings
                })
              }
            >
              🖨️ Print 80mm Receipt
            </button>

            <button
              type="button"
              onClick={() =>
                shareInvoiceOnWhatsApp({
                  invoice: lastCreatedInvoice.invoice,
                  items: lastCreatedInvoice.items,
                  settings,
                  customerPhone: lastCreatedInvoice.customerPhone
                })
              }
              style={{
                padding: "10px 16px",
                borderRadius: "8px",
                border: "1px solid #16a34a",
                background: "#ffffff",
                color: "#15803d",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              📲 Send on WhatsApp
            </button>

            <button
              type="button"
              onClick={() => setLastCreatedInvoice(null)}
              style={{
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                background: "transparent",
                color: "#475569",
                cursor: "pointer"
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* QUICK BARCODE & VOICE BILLING BAR */}
      <div className="product-form-card">
        <div className="section-heading">
          <h3>Quick Scan & Voice Billing</h3>
        </div>

        <div className="product-form-grid">
          <div className="product-field">
            <label>Scan / Enter Barcode (USB Scanner Ready)</label>
            <input
              ref={barcodeFieldRef}
              type="text"
              placeholder="Scan barcode & press Enter..."
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              onKeyDown={handleBarcodeKeyDown}
            />
          </div>

          <div className="product-field" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="primary-button"
              onClick={() => setScannerOpen(true)}
            >
              📷 Scan with Camera
            </button>
          </div>

          <div className="product-field">
            <label>Voice Language</label>
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value)}
            >
              <option value="en-IN">English (India)</option>
              <option value="bn-IN">বাংলা (Bengali)</option>
              <option value="hi-IN">हिन्दी (Hindi)</option>
            </select>
          </div>

          <div className="product-field" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="primary-button"
              onClick={toggleVoiceBilling}
              style={{
                background: isListening ? "#dc2626" : undefined
              }}
            >
              {isListening ? "⏹ Listening... (Tap to Stop)" : "🎤 Voice Add Items"}
            </button>
          </div>
        </div>

        {voiceTranscript && (
          <p style={{ marginTop: "10px", marginBottom: 0, fontSize: "13px", color: "#475569" }}>
            Heard: <strong>"{voiceTranscript}"</strong>
          </p>
        )}
      </div>

      {/* MANUAL CUSTOMER & ITEM SELECTION */}
      <div className="product-form-card">
        <div className="section-heading">
          <h3>Customer & Manual Item Selection</h3>
        </div>

        <div className="product-form-grid">
          <div className="product-field">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label>Select Customer</label>
              <button
                type="button"
                onClick={() => setCustomerModalOpen(true)}
                disabled={!isOnline}
                style={{
                  border: "none",
                  background: "transparent",
                  color: isOnline ? "#2563eb" : "#94a3b8",
                  fontWeight: 600,
                  fontSize: "12px",
                  cursor: isOnline ? "pointer" : "not-allowed",
                  padding: 0
                }}
              >
                + New Customer
              </button>
            </div>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || c.customer_name} {c.phone ? `(${c.phone})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="product-field">
            <label>Select Product</label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              <option value="">-- Choose Product --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id} disabled={Number(p.stock || 0) <= 0}>
                  {p.name || p.product_name} — ₹{p.selling_price || p.price || 0} (Stock:{" "}
                  {p.stock ?? 0})
                </option>
              ))}
            </select>
          </div>

          <div className="product-field">
            <label>Quantity</label>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>

          <div className="product-field" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="primary-button" onClick={handleAddItem}>
              + Add to Bill
            </button>
          </div>
        </div>
      </div>

      {/* BILL ITEMS & CHECKOUT */}
      <div className="product-list-card">
        <div className="section-heading">
          <h3>Bill Items</h3>
        </div>

        {cart.length === 0 ? (
          <div className="empty-state">No items added to the current bill yet.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Unit Price</th>
                  <th>Qty</th>
                  <th>Total</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {cart.map((item) => (
                  <tr key={item.product_id}>
                    <td>{item.product_name}</td>
                    <td>₹{item.price.toFixed(2)}</td>
                    <td>{item.quantity}</td>
                    <td>₹{item.total.toFixed(2)}</td>
                    <td>
                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => handleRemoveItem(item.product_id)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <form onSubmit={handleGenerateBill} className="billing-summary-box">
          <div className="product-form-grid">
            <div className="product-field">
              <label>Tax (%)</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
              />
            </div>

            <div className="product-field">
              <label>Discount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>

            <div className="product-field">
              <label>Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Credit / Khata">Credit / Khata (Full Udhaar)</option>
              </select>
            </div>

            <div className="product-field">
              <label>Paid Amount (₹)</label>
              <input
                type="number"
                min="0"
                max={grandTotal}
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="billing-totals">
            <div>Subtotal: <strong>₹{subtotal.toFixed(2)}</strong></div>
            <div>Tax: <strong>₹{taxAmount.toFixed(2)}</strong></div>
            <div>Discount: <strong>- ₹{discountAmount.toFixed(2)}</strong></div>
            <div className="grand-total">Grand Total: <strong>₹{grandTotal.toFixed(2)}</strong></div>
            <div>Paid Now: <strong style={{ color: "#16a34a" }}>₹{numericPaid.toFixed(2)}</strong></div>
            {dueAmount > 0 && (
              <div style={{ color: "#dc2626", fontWeight: 700 }}>
                Remaining Due (Smart Khata): ₹{dueAmount.toFixed(2)}
              </div>
            )}
          </div>

          {dueAmount > 0 && !selectedCustomerId && (
            <div className="dashboard-error" style={{ marginTop: "10px" }}>
              Select a registered customer at the top to save ₹{dueAmount.toFixed(2)} in Smart Khata.
            </div>
          )}

          <div className="product-form-actions">
            <button
              type="submit"
              className="primary-button"
              disabled={submitting || cart.length === 0 || (dueAmount > 0 && !selectedCustomerId)}
            >
              {submitting ? "Generating..." : "Complete & Save Invoice"}
            </button>
          </div>
        </form>
      </div>

      {/* BARCODE CAMERA MODAL */}
      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleBarcodeDetected}
      />

      {/* QUICK ADD CUSTOMER MODAL */}
      {customerModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 1000
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "14px",
              maxWidth: "420px",
              width: "100%",
              padding: "22px"
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "14px"
              }}
            >
              <h3 style={{ margin: 0 }}>Quick Add Customer</h3>
              <button
                type="button"
                onClick={() => setCustomerModalOpen(false)}
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "20px",
                  cursor: "pointer"
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleQuickAddCustomer} style={{ display: "grid", gap: "12px" }}>
              <div className="product-field">
                <label>Customer Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Enter full name"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                />
              </div>

              <div className="product-field">
                <label>Phone Number (for WhatsApp & Khata)</label>
                <input
                  type="tel"
                  placeholder="e.g., 9876543210"
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                />
              </div>

              <div className="product-field">
                <label>Address (Optional)</label>
                <input
                  type="text"
                  placeholder="Area or street"
                  value={newCustomerAddress}
                  onChange={(e) => setNewCustomerAddress(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(false)}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    cursor: "pointer"
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  style={{ flex: 1 }}
                  disabled={savingCustomer}
                >
                  {savingCustomer ? "Saving..." : "Save & Select"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Billing;