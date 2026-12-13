import { useEffect, useRef } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";

export default function BarcodeScannerModal({ open, onClose, onScanSuccess }) {
  const scannerRef = useRef(null);
  const lastScannedRef = useRef({ code: "", time: 0 });

  useEffect(() => {
    if (!open) return;

    const scanner = new Html5QrcodeScanner(
      "smartbiz-barcode-reader",
      {
        fps: 10,
        qrbox: { width: 250, height: 150 },
        rememberLastUsedCamera: true
      },
      false
    );

    scanner.render(
      (decodedText) => {
        const now = Date.now();
        // Prevent duplicate rapid scans within 1.5 seconds
        if (
          decodedText === lastScannedRef.current.code &&
          now - lastScannedRef.current.time < 1500
        ) {
          return;
        }
        lastScannedRef.current = { code: decodedText, time: now };
        onScanSuccess(decodedText.trim());
      },
      () => {
        // Ignore frame-by-frame scan misses
      }
    );

    scannerRef.current = scanner;

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [open, onScanSuccess]);

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.6)",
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
          maxWidth: "460px",
          width: "100%",
          padding: "20px"
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px"
          }}
        >
          <h3 style={{ margin: 0 }}>Scan Product Barcode</h3>
          <button
            type="button"
            onClick={onClose}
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

        <div id="smartbiz-barcode-reader" style={{ width: "100%" }} />

        <p style={{ fontSize: "12px", color: "#64748b", marginTop: "10px", marginBottom: 0 }}>
          Hold the product barcode inside the box. Items are added automatically to the bill.
        </p>
      </div>
    </div>
  );
}