"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

export default function ReceiptModal({ order, shopName, shopPhone = "", onClose, onNotify }) {
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  if (!order) return null;

  const shortId = String(order._id || "").slice(-6).toUpperCase();
  const createdStr = new Date(order.createdAt).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  async function sendPdfOnWhatsApp() {
    setSending(true);
    setMsg("");
    setErr("");
    try {
      const res = await api(`/api/orders/${order._id}/bill`, { method: "POST" });
      const okText = `PDF bill (${res.fileName}) sent on WhatsApp!`;
      setMsg(okText);
      onNotify?.(okText);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Order Receipt">
      <div className="receipt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-paper" id="printable-receipt">
          <div className="receipt-header">
            <h3>{shopName || "Smart POS"}</h3>
            {shopPhone && <p>WhatsApp: {shopPhone}</p>}
            <p className="receipt-divider">--------------------------------</p>
          </div>

          <div className="receipt-meta">
            <div><span>Receipt #:</span><strong>{shortId}</strong></div>
            <div><span>Date:</span><span>{createdStr}</span></div>
            <div><span>Channel:</span><span>{order.source === "whatsapp" ? "WhatsApp" : "Walk-in Counter"}</span></div>
            {order.customerPhone && (
              <div><span>Customer:</span><span>{order.customerPhone}</span></div>
            )}
            <div><span>Status:</span><span style={{ textTransform: "uppercase" }}>{order.status}</span></div>
          </div>

          <p className="receipt-divider">--------------------------------</p>

          <div className="receipt-items">
            <div className="receipt-items-label">ORDER ITEMS</div>
            <p>{order.itemsSummary}</p>
          </div>

          <p className="receipt-divider">--------------------------------</p>

          <div className="receipt-total">
            <span>TOTAL AMOUNT</span>
            <strong>{money(order.totalAmount)}</strong>
          </div>

          <p className="receipt-footer">Thank you for shopping with us!</p>
        </div>

        {err && <div className="error no-print" style={{ marginTop: 10 }}>{err}</div>}
        {msg && <div className="wa-success no-print" style={{ marginTop: 10 }}>{msg}</div>}

        <div className="receipt-actions no-print">
          {order.customerPhone && (
            <button
              type="button"
              className="btn success"
              disabled={sending}
              onClick={sendPdfOnWhatsApp}
              style={{ flexBasis: "100%" }}
            >
              {sending ? "Sending PDF…" : "📄 Send PDF Bill on WhatsApp"}
            </button>
          )}
          <a
            href={`/api/orders/${order._id}/bill`}
            target="_blank"
            rel="noreferrer"
            className="btn"
            style={{ textDecoration: "none", textAlign: "center" }}
          >
            ⬇ Download PDF
          </a>
          <button type="button" className="btn primary" onClick={() => window.print()}>
            🖨️ Print Bill
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
