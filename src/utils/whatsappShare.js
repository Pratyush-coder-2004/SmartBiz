export function shareInvoiceOnWhatsApp({
  invoice,
  items = [],
  settings = {},
  customerPhone = ""
}) {
  const businessName = settings.business_name || "SmartBiz";
  const dateStr = invoice.created_at
    ? new Date(invoice.created_at).toLocaleDateString("en-IN")
    : new Date().toLocaleDateString("en-IN");

  const total = Number(invoice.total_amount || 0);
  const paid =
    invoice.paid_amount !== undefined && invoice.paid_amount !== null
      ? Number(invoice.paid_amount)
      : total;
  const due =
    invoice.due_amount !== undefined && invoice.due_amount !== null
      ? Number(invoice.due_amount)
      : Math.max(0, total - paid);

  const itemLines =
    items.length > 0
      ? items
          .map(
            (i, idx) =>
              `${idx + 1}. ${i.product_name} (${i.quantity} × ₹${Number(
                i.price || 0
              ).toFixed(2)}) = ₹${Number(i.total || 0).toFixed(2)}`
          )
          .join("\n")
      : "• Itemized bill attached";

  const messageLines = [
    `*${businessName} — Digital Receipt*`,
    `Invoice: *#INV-${invoice.id}* | Date: ${dateStr}`,
    `Customer: *${invoice.customer_name || "Walk-in Customer"}*`,
    `-------------------------`,
    itemLines,
    `-------------------------`,
    `*Grand Total:* ₹${total.toFixed(2)}`,
    `*Paid (${invoice.payment_method || "Cash"}):* ₹${paid.toFixed(2)}`,
    due > 0 ? `*Balance Due (Khata):* ₹${due.toFixed(2)}` : `*Status:* Paid in Full ✓`,
    ``,
    settings.invoice_footer || "Thank you for shopping with us!"
  ];

  const encodedText = encodeURIComponent(messageLines.join("\n"));
  const digitsOnly = String(customerPhone || "").replace(/\D/g, "");
  const formattedPhone =
    digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;

  const url = formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;

  window.open(url, "_blank", "noopener,noreferrer");
}