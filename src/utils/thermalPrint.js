export function printThermalReceipt({ invoice, items = [], settings = {} }) {
  const businessName = settings.business_name || "SmartBiz Store";
  const tagline = settings.tagline || "";
  const address = settings.address || "";
  const phone = settings.phone || "";
  const gstin = settings.tax_number || "";
  const footerNote = settings.invoice_footer || "Thank you for your business!";

  const dateStr = invoice.created_at
    ? new Date(invoice.created_at).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
      })
    : new Date().toLocaleString("en-IN");

  const subtotal = Number(invoice.subtotal || 0);
  const tax = Number(invoice.tax_amount || 0);
  const discount = Number(invoice.discount || 0);
  const total = Number(invoice.total_amount || 0);
  const paid =
    invoice.paid_amount !== undefined && invoice.paid_amount !== null
      ? Number(invoice.paid_amount)
      : total;
  const due =
    invoice.due_amount !== undefined && invoice.due_amount !== null
      ? Number(invoice.due_amount)
      : Math.max(0, total - paid);

  const itemRowsHtml = items
    .map(
      (item) => `
      <tr>
        <td style="padding: 4px 0; text-align: left;">
          ${item.product_name || "Item"}<br/>
          <span style="font-size: 11px; color: #333;">
            ${item.quantity} x ₹${Number(item.price || 0).toFixed(2)}
          </span>
        </td>
        <td style="padding: 4px 0; text-align: right; vertical-align: top; font-weight: 600;">
          ₹${Number(item.total || 0).toFixed(2)}
        </td>
      </tr>
    `
    )
    .join("");

  const receiptHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8" />
      <title>Receipt #${invoice.id}</title>
      <style>
        @page {
          size: 80mm auto;
          margin: 0;
        }
        * {
          box-sizing: border-box;
          font-family: 'Courier New', Courier, monospace;
        }
        body {
          width: 76mm;
          margin: 0 auto;
          padding: 4mm 2mm;
          color: #000;
          font-size: 12px;
          line-height: 1.35;
        }
        .center { text-align: center; }
        .bold { font-weight: bold; }
        .divider {
          border-top: 1px dashed #000;
          margin: 6px 0;
        }
        table {
          width: 100%;
          border-collapse: collapse;
        }
        .totals td {
          padding: 2px 0;
        }
        .grand-total {
          font-size: 14px;
          font-weight: bold;
          border-top: 1px dashed #000;
          border-bottom: 1px dashed #000;
          padding: 5px 0 !important;
        }
        @media print {
          body { width: 76mm; }
        }
      </style>
    </head>
    <body>
      <div class="center">
        <div class="bold" style="font-size: 16px;">${businessName}</div>
        ${tagline ? `<div style="font-size: 11px;">${tagline}</div>` : ""}
        ${address ? `<div style="font-size: 11px;">${address}</div>` : ""}
        ${phone ? `<div style="font-size: 11px;">Ph: ${phone}</div>` : ""}
        ${gstin ? `<div style="font-size: 11px;">GSTIN: ${gstin}</div>` : ""}
      </div>

      <div class="divider"></div>

      <div style="font-size: 11px;">
        <div><strong>Bill No:</strong> #INV-${invoice.id}</div>
        <div><strong>Date:</strong> ${dateStr}</div>
        <div><strong>Customer:</strong> ${invoice.customer_name || "Walk-in Customer"}</div>
        <div><strong>Payment:</strong> ${invoice.payment_method || "Cash"} (${invoice.payment_status || "Paid"})</div>
      </div>

      <div class="divider"></div>

      <table>
        <thead>
          <tr style="border-bottom: 1px dashed #000;">
            <th style="text-align: left; padding-bottom: 4px;">Item</th>
            <th style="text-align: right; padding-bottom: 4px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>

      <div class="divider"></div>

      <table class="totals">
        <tr>
          <td>Subtotal:</td>
          <td style="text-align: right;">₹${subtotal.toFixed(2)}</td>
        </tr>
        ${
          tax > 0
            ? `<tr><td>Tax / GST:</td><td style="text-align: right;">₹${tax.toFixed(2)}</td></tr>`
            : ""
        }
        ${
          discount > 0
            ? `<tr><td>Discount:</td><td style="text-align: right;">- ₹${discount.toFixed(2)}</td></tr>`
            : ""
        }
        <tr>
          <td class="grand-total">GRAND TOTAL:</td>
          <td class="grand-total" style="text-align: right;">₹${total.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Paid Amount:</td>
          <td style="text-align: right;">₹${paid.toFixed(2)}</td>
        </tr>
        ${
          due > 0
            ? `<tr><td class="bold">Balance Due (Khata):</td><td class="bold" style="text-align: right;">₹${due.toFixed(2)}</td></tr>`
            : ""
        }
      </table>

      <div class="divider"></div>

      <div class="center" style="font-size: 11px; margin-top: 6px;">
        <div>${footerNote}</div>
        <div style="margin-top: 4px; font-size: 10px;">Powered by SmartBiz</div>
      </div>

      <script>
        window.onload = function () {
          window.focus();
          window.print();
          setTimeout(function () { window.close(); }, 400);
        };
      </script>
    </body>
    </html>
  `;

  const printWindow = window.open("", "_blank", "width=380,height=650");
  if (!printWindow) {
    alert("Popup blocked! Please allow popups in your browser to print thermal receipts.");
    return;
  }
  printWindow.document.open();
  printWindow.document.write(receiptHtml);
  printWindow.document.close();
}