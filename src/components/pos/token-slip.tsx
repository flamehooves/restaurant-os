"use client";

// A token slip for a receipt printer. Rendered off screen; printTokenSlip() prints only it.
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";

export interface SlipData {
  shop: string;
  token: number;
  items: { name: string; quantity: number; notes?: string | null }[];
  total: number;
  method: string;
  at: Date;
  trackerUrl: string | null;
}

export function TokenSlip({ slip, paper }: { slip: SlipData | null; paper: 58 | 80 }) {
  if (!slip || typeof document === "undefined") return null;
  const w = paper === 80 ? "72mm" : "48mm";
  return createPortal(
    <div id="token-slip-root" aria-hidden>
      <style>{`@media print { @page { size: ${paper}mm auto; margin: 3mm 0; } }`}</style>
      <div style={{ width: w, margin: "0 auto", fontFamily: "ui-monospace, Menlo, monospace", color: "#000", fontSize: paper === 80 ? 12 : 10.5, lineHeight: 1.35 }}>
        <p style={{ textAlign: "center", fontWeight: 700, fontSize: paper === 80 ? 15 : 13 }}>{slip.shop}</p>
        <p style={{ textAlign: "center", marginTop: 2 }}>
          {slip.at.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} {slip.at.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
        </p>
        <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
        <p style={{ textAlign: "center", letterSpacing: 2 }}>TOKEN</p>
        <p style={{ textAlign: "center", fontWeight: 900, fontSize: paper === 80 ? 64 : 52, lineHeight: 1 }}>{slip.token}</p>
        <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
        {slip.items.map((i, k) => (
          <p key={k}>{i.quantity} x {i.name}{i.notes ? ` (${i.notes})` : ""}</p>
        ))}
        <p style={{ marginTop: 4, fontWeight: 700 }}>Paid ₹{Math.round(slip.total)} {slip.method}</p>
        {slip.trackerUrl && (
          <div style={{ textAlign: "center", marginTop: 8 }}>
            <QRCodeSVG value={slip.trackerUrl} size={paper === 80 ? 120 : 96} level="M" />
            <p style={{ marginTop: 4 }}>Scan to see when it is ready</p>
          </div>
        )}
        <p style={{ textAlign: "center", marginTop: 6 }}>Please wait for your number</p>
      </div>
    </div>,
    document.body,
  );
}

/** Print only the slip (the browser shows its print dialog unless kiosk printing is on) */
export function printTokenSlip() {
  document.body.classList.add("printing-slip");
  const done = () => { document.body.classList.remove("printing-slip"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  // Let React paint the new slip first
  requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
}
