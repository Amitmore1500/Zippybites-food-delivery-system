const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const fallbackLogoSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="260" height="64" viewBox="0 0 260 64">
    <rect width="260" height="64" fill="#ffffff"/>
    <text x="0" y="43" fill="#111111" font-family="Arial, Helvetica, sans-serif" font-size="36" font-weight="800">Zippybites</text>
  </svg>
`;

const fallbackLogoDataUrl = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
  fallbackLogoSvg
)}`;

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const formatCurrency = (amount) => currency.format(Number(amount || 0));

const formatDate = (date) => {
  if (!date) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
};

const getCustomerName = (address = {}) =>
  [address.firstName, address.lastName].filter(Boolean).join(" ") || "Customer";

const getShippingAddress = (address = {}) =>
  [
    address.street,
    address.city,
    address.state,
    address.country,
    address.zipcode,
  ]
    .filter(Boolean)
    .join(", ");

const getTotals = (order) => {
  const subtotal = (order.items || []).reduce(
    (total, item) => total + Number(item.price || 0) * Number(item.quantity || 0),
    0
  );
  const grandTotal = Number(order.amount || subtotal);
  const taxes = Number(order.taxes || order.tax || 0);
  const deliveryFee = Math.max(grandTotal - subtotal - taxes, 0);

  return {
    subtotal,
    taxes,
    deliveryFee,
    grandTotal,
  };
};

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

const resolveLogoDataUrl = async (logoSrc) => {
  if (!logoSrc) {
    return fallbackLogoDataUrl;
  }

  if (logoSrc.startsWith("data:")) {
    return logoSrc;
  }

  try {
    const response = await fetch(logoSrc);
    if (!response.ok) {
      return fallbackLogoDataUrl;
    }

    const blob = await response.blob();
    return await blobToDataUrl(blob);
  } catch (error) {
    return fallbackLogoDataUrl;
  }
};

const buildInvoiceHtml = (order, logoSrc) => {
  const totals = getTotals(order);
  const customerName = getCustomerName(order.address);
  const shippingAddress = getShippingAddress(order.address);
  const shortOrderId = order._id ? `#${String(order._id).slice(-8).toUpperCase()}` : "#N/A";
  const itemRows = (order.items || [])
    .map((item) => {
      const qty = Number(item.quantity || 0);
      const price = Number(item.price || 0);
      const lineTotal = qty * price;

      return `
        <tr>
          <td>${escapeHtml(item.name)}</td>
          <td class="text-center">${qty}</td>
          <td class="text-right">${formatCurrency(price)}</td>
          <td class="text-right">${formatCurrency(lineTotal)}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <!doctype html>
    <html>
      <head>
        <title>Zippybites Invoice ${escapeHtml(shortOrderId)}</title>
        <style>
          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            background: #ffffff;
            color: #111111;
            font-family: Arial, Helvetica, sans-serif;
            font-size: 14px;
            line-height: 1.5;
          }

          .invoice {
            width: min(820px, 100%);
            margin: 24px auto;
            border: 1px solid #111111;
            padding: 32px;
          }

          .invoice-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 24px;
            border-bottom: 2px solid #111111;
            padding-bottom: 18px;
          }

          .brand {
            display: flex;
            align-items: center;
            gap: 12px;
          }

          .brand img {
            max-width: 54px;
            max-height: 54px;
            object-fit: contain;
          }

          .brand h1 {
            margin: 0;
            font-size: 28px;
            letter-spacing: 0;
          }

          .brand p,
          .invoice-meta p,
          .customer-box p {
            margin: 2px 0;
          }

          .invoice-meta {
            text-align: right;
          }

          .invoice-meta h2 {
            margin: 0 0 8px;
            font-size: 22px;
          }

          .customer-section {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin: 24px 0;
          }

          .customer-box {
            border: 1px solid #333333;
            padding: 14px;
            min-height: 112px;
          }

          .customer-box h3 {
            margin: 0 0 8px;
            font-size: 15px;
            text-transform: uppercase;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 14px;
          }

          th,
          td {
            border: 1px solid #333333;
            padding: 10px;
          }

          th {
            background: #f2f2f2;
            font-weight: 700;
            text-align: left;
          }

          .text-center {
            text-align: center;
          }

          .text-right {
            text-align: right;
          }

          .totals {
            width: min(360px, 100%);
            margin-left: auto;
            margin-top: 22px;
            border: 1px solid #333333;
          }

          .totals-row {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            padding: 9px 12px;
            border-bottom: 1px solid #333333;
          }

          .totals-row:last-child {
            border-bottom: none;
          }

          .grand-total {
            font-size: 17px;
            font-weight: 700;
          }

          .invoice-footer {
            margin-top: 32px;
            border-top: 1px solid #333333;
            padding-top: 14px;
            text-align: center;
          }

          @media print {
            body {
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }

            .invoice {
              margin: 0;
              width: 100%;
              border: 1px solid #111111;
            }

            .no-print {
              display: none !important;
            }
          }
        </style>
      </head>
      <body>
        <main class="invoice">
          <section class="invoice-header">
            <div class="brand">
              ${
                logoSrc
                  ? `<img src="${escapeHtml(logoSrc)}" alt="" aria-hidden="true" onerror="this.style.display='none'" />`
                  : ""
              }
              <div>
                <h1>Zippybites</h1>
                <p>Fresh food delivered fast</p>
              </div>
            </div>

            <div class="invoice-meta">
              <h2>Invoice</h2>
              <p><strong>Order ID:</strong> ${escapeHtml(shortOrderId)}</p>
              <p><strong>Date:</strong> ${escapeHtml(formatDate(order.createdAt || order.date))}</p>
            </div>
          </section>

          <section class="customer-section">
            <div class="customer-box">
              <h3>Customer</h3>
              <p><strong>${escapeHtml(customerName)}</strong></p>
              <p>${escapeHtml(order.address?.phone || "")}</p>
              <p>${escapeHtml(order.address?.email || "")}</p>
            </div>

            <div class="customer-box">
              <h3>Shipping Address</h3>
              <p>${escapeHtml(shippingAddress || "N/A")}</p>
            </div>
          </section>

          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th class="text-center">Qty</th>
                <th class="text-right">Price</th>
                <th class="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemRows}
            </tbody>
          </table>

          <section class="totals">
            <div class="totals-row">
              <span>Subtotal</span>
              <span>${formatCurrency(totals.subtotal)}</span>
            </div>
            <div class="totals-row">
              <span>Taxes</span>
              <span>${formatCurrency(totals.taxes)}</span>
            </div>
            ${
              totals.deliveryFee > 0
                ? `<div class="totals-row">
                    <span>Delivery Fee</span>
                    <span>${formatCurrency(totals.deliveryFee)}</span>
                  </div>`
                : ""
            }
            <div class="totals-row grand-total">
              <span>Grand Total</span>
              <span>${formatCurrency(totals.grandTotal)}</span>
            </div>
          </section>

          <footer class="invoice-footer">
            <p><strong>Thank you for ordering from Zippybites.</strong></p>
            <p>This invoice was generated electronically.</p>
          </footer>
        </main>
      </body>
    </html>
  `;
};

const printFromFrame = (html) => {
  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  document.body.appendChild(frame);

  const frameWindow = frame.contentWindow;
  frameWindow.document.open();
  frameWindow.document.write(html);
  frameWindow.document.close();

  let hasPrinted = false;
  const triggerPrint = () => {
    if (hasPrinted) {
      return;
    }

    hasPrinted = true;
    frameWindow.focus();
    frameWindow.print();
    setTimeout(() => document.body.removeChild(frame), 500);
  };

  frameWindow.onload = triggerPrint;
  setTimeout(triggerPrint, 500);
};

export const printInvoice = async (order, logoSrc) => {
  if (!order) {
    return;
  }

  const printWindow = window.open("", "_blank", "width=900,height=700");
  const logoDataUrl = await resolveLogoDataUrl(logoSrc);
  const html = buildInvoiceHtml(order, logoDataUrl);

  if (!printWindow) {
    printFromFrame(html);
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();

  let hasPrinted = false;
  const triggerPrint = () => {
    if (hasPrinted) {
      return;
    }

    hasPrinted = true;
    printWindow.print();
  };

  printWindow.onload = triggerPrint;
  setTimeout(triggerPrint, 500);
};
