export interface ReceiptItem {
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  /** Special request, printed under the item */
  notes?: string | null;
}

export interface ReceiptData {
  orgName: string;
  orgLogo?: string | null;
  orgAddress?: string;
  orgPhone?: string;
  orgGstin?: string;
  orderNumber: string;
  orderType: string;
  tableNumber?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  cashierName: string;
  paymentMethod: string;
  printedAt: Date;
  items: ReceiptItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  tipAmount: number;
  total: number;
  loyaltyPointsEarned?: number;
  loyaltyPointsBalance?: number;
}

export function printReceipt(data: ReceiptData): void {
  const win = window.open("", "_blank", "width=400,height=700,scrollbars=yes");
  if (!win) { alert("Please allow popups to print receipts"); return; }

  const fmt = (n: number) => `₹${n.toFixed(2)}`;
  const date = data.printedAt;
  const dateStr = date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

  const itemRows = data.items.map(item => `
    <tr>
      <td style="padding:2px 0;vertical-align:top;">
        ${item.name}<br/>
        ${item.notes ? `<span style="font-style:italic;font-size:10px;">${item.notes.replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c] as string))}</span><br/>` : ""}
        <span style="color:#666;font-size:10px;">${item.quantity} × ${fmt(item.unitPrice)}</span>
      </td>
      <td style="padding:2px 0;text-align:right;vertical-align:top;white-space:nowrap;">${fmt(item.total)}</td>
    </tr>
  `).join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Receipt — ${data.orderNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 12px;
      width: 302px;          /* 80mm thermal */
      margin: 0 auto;
      padding: 12px 8px;
      color: #000;
      background: #fff;
    }
    .center { text-align: center; }
    .bold   { font-weight: bold; }
    .divider { border-top: 1px dashed #000; margin: 6px 0; }
    .row    { display: flex; justify-content: space-between; margin: 2px 0; }
    .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 14px; margin: 4px 0; }
    table   { width: 100%; border-collapse: collapse; }
    td      { font-size: 12px; }
    .logo   { max-width: 80px; max-height: 60px; object-fit: contain; margin: 0 auto 4px; display: block; }
    .tag    { font-size: 10px; color: #555; }
    .loyalty { font-size: 10px; background: #f5f5f5; border: 1px dashed #ccc; padding: 4px 6px; margin-top: 6px; text-align: center; }
    @media print {
      body { width: 100%; padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>

  ${data.orgLogo ? `<img class="logo" src="${data.orgLogo}" alt="logo"/>` : ""}
  <div class="center bold" style="font-size:16px;">${data.orgName}</div>
  ${data.orgAddress ? `<div class="center tag">${data.orgAddress}</div>` : ""}
  ${data.orgPhone ? `<div class="center tag">Ph: ${data.orgPhone}</div>` : ""}
  ${data.orgGstin ? `<div class="center tag">GSTIN: ${data.orgGstin}</div>` : ""}

  <div class="divider"></div>

  <div class="row"><span class="bold">${data.orderNumber}</span><span>${dateStr}</span></div>
  <div class="row"><span>${data.orderType}${data.tableNumber ? ` — Table ${data.tableNumber}` : ""}</span><span>${timeStr}</span></div>
  ${data.customerName ? `<div class="row"><span>Customer:</span><span>${data.customerName}${data.customerPhone ? ` (${data.customerPhone})` : ""}</span></div>` : ""}
  <div class="row"><span>Cashier:</span><span>${data.cashierName}</span></div>

  <div class="divider"></div>

  <table>
    <tbody>
      ${itemRows}
    </tbody>
  </table>

  <div class="divider"></div>

  <div class="row"><span>Subtotal</span><span>${fmt(data.subtotal)}</span></div>
  ${data.discountAmount > 0 ? `<div class="row"><span>Discount</span><span>−${fmt(data.discountAmount)}</span></div>` : ""}
  <div class="row"><span>GST (5%)</span><span>${fmt(data.taxAmount)}</span></div>
  ${data.tipAmount > 0 ? `<div class="row"><span>Tip</span><span>${fmt(data.tipAmount)}</span></div>` : ""}

  <div class="divider"></div>
  <div class="total-row"><span>TOTAL</span><span>${fmt(data.total)}</span></div>
  <div class="row tag"><span>Payment:</span><span>${data.paymentMethod}</span></div>

  ${data.loyaltyPointsEarned ? `
  <div class="loyalty">
    ⭐ ${data.loyaltyPointsEarned} loyalty points earned!
    ${data.loyaltyPointsBalance != null ? `<br/>Balance: ${data.loyaltyPointsBalance} pts` : ""}
  </div>` : ""}

  <div class="divider"></div>
  <div class="center tag" style="margin-top:8px;">Thank you for dining with us!</div>
  <div class="center tag">Powered by Restos</div>

  <div class="no-print" style="margin-top:16px;text-align:center;">
    <button onclick="window.print()" style="padding:8px 24px;font-size:14px;cursor:pointer;border:1px solid #000;background:#000;color:#fff;border-radius:4px;">
      🖨 Print
    </button>
    <button onclick="window.close()" style="padding:8px 16px;font-size:14px;cursor:pointer;border:1px solid #ccc;background:#fff;margin-left:8px;border-radius:4px;">
      Close
    </button>
  </div>

</body>
</html>`;

  win.document.write(html);
  win.document.close();
  // Small delay so images can load before print dialog
  setTimeout(() => { try { win.focus(); win.print(); } catch { /* popup blocked */ } }, 600);
}
