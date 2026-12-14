"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

export default function WhatsAppTab({ onOrderSent, onConnectionChange }) {
  const [config, setConfig] = useState(null);
  const [bridge, setBridge] = useState({
    status: "disconnected",
    qrDataUrl: null,
    connectedUser: null,
    autoReply: false,
    onlyOrders: true,
    error: "",
    logs: [],
  });
  const [bridgeBusy, setBridgeBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [fromPhone, setFromPhone] = useState("+923001234567");
  const [message, setMessage] = useState("2 fresh buffalo milk and 1 panadol extra");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const autoStarted = useRef(false);

  const fetchBridge = useCallback(async () => {
    try {
      const b = await api("/api/whatsapp/bridge");
      setBridge(b);
      onConnectionChange?.(b.status === "connected" ? b.connectedUser?.phone || "" : "");

      // Auto-generate QR code on first open if disconnected so user can scan immediately
      if (!autoStarted.current && b.status === "disconnected") {
        autoStarted.current = true;
        api("/api/whatsapp/bridge", { method: "POST", body: { action: "connect" } })
          .then((next) => setBridge(next))
          .catch(() => {});
      }
    } catch {}
  }, [onConnectionChange]);

  useEffect(() => {
    api("/api/whatsapp/config")
      .then((c) => setConfig(c))
      .catch(() => {});
    fetchBridge();
    const id = setInterval(fetchBridge, 2000);
    return () => clearInterval(id);
  }, [fetchBridge]);

  async function bridgeAction(action) {
    setBridgeBusy(true);
    try {
      const b = await api("/api/whatsapp/bridge", {
        method: "POST",
        body: { action },
      });
      setBridge(b);
      onConnectionChange?.(b.status === "connected" ? b.connectedUser?.phone || "" : "");
    } catch (err) {
      setBridge((prev) => ({ ...prev, error: err.message }));
    } finally {
      setBridgeBusy(false);
    }
  }

  const isConnected = bridge.status === "connected";
  const connectedPhone = isConnected ? bridge.connectedUser?.phone || "" : "";
  const connectedDigits = connectedPhone.replace(/\D/g, "");
  const dynamicWaLink = connectedDigits ? `https://wa.me/${connectedDigits}` : "";

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const webhookUrl = `${origin}${config?.webhookPath || "/api/webhooks/whatsapp"}`;

  function copyText(label, value) {
    if (!value) return;
    navigator.clipboard?.writeText(value).then(() => {
      setCopied(label);
      setTimeout(() => setCopied(""), 2000);
    });
  }

  async function sendTestOrder(e) {
    e.preventDefault();
    setSending(true);
    setError("");
    setFeedback("");
    try {
      const res = await api("/api/webhooks/whatsapp", {
        method: "POST",
        body: { from: fromPhone, message },
      });
      setFeedback(`Test order created: ${res.order?.itemsSummary || "Received"}`);
      onOrderSent?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  const statusLabel = {
    connected: "Connected & Reading Orders",
    qr: "Scan QR Code",
    connecting: "Generating QR…",
    disconnected: "Not Connected",
  }[bridge.status] || bridge.status;

  return (
    <section className="panel">
      <h2>WhatsApp Live Connection</h2>

      <div className="wa-card wa-live-card" style={{ marginBottom: 18 }}>
        <div className="wa-card-top">
          <div>
            <span
              className={`tag ${
                bridge.status === "connected"
                  ? "whatsapp"
                  : bridge.status === "disconnected"
                  ? "cancelled"
                  : "pending"
              }`}
            >
              {statusLabel}
            </span>
            <h3 style={{ marginTop: 8, marginBottom: 4 }}>
              {isConnected
                ? `WhatsApp Connected${connectedPhone ? `: ${connectedPhone}` : ""}`
                : "Scan QR Code to Connect Any WhatsApp"}
            </h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {isConnected
                ? "Aapka WhatsApp live connected hai — ab har naya order khud Live Orders mein show hoga."
                : "Kisi bhi shop ka WhatsApp QR scan karke connect karein — scan hote hi us number par aane wale orders khud Live Orders mein show honge."}
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {isConnected ? (
              <button
                type="button"
                className="btn small danger"
                disabled={bridgeBusy}
                onClick={() => bridgeAction("logout")}
              >
                {bridgeBusy ? "Logging out…" : "Logout WhatsApp"}
              </button>
            ) : (
              <button
                type="button"
                className="btn success"
                disabled={bridgeBusy}
                onClick={() => bridgeAction("connect")}
              >
                {bridgeBusy || bridge.status === "connecting"
                  ? "Connecting…"
                  : bridge.status === "qr"
                  ? "Refresh QR"
                  : "Login / Connect WhatsApp"}
              </button>
            )}
          </div>
        </div>

        {bridge.isServerless && (
          <div className="low-stock-banner" style={{ marginTop: 10, marginBottom: 10 }}>
            <strong>⚠ Vercel Serverless Notice:</strong> Vercel har request ke baad background connection band kar deta hai, isliye 24/7 live QR WhatsApp messages read karne ke liye is project ko <strong>Local PC (<code>npm run dev</code>)</strong> ya <strong>Render.com / Railway</strong> par chalayein (ya Vercel par neeche wala <strong>Meta Cloud API Webhook</strong> use karein).
          </div>
        )}

        {bridge.error && <div className="error">{bridge.error}</div>}

        {!isConnected && bridge.status === "qr" && bridge.qrDataUrl && (
          <div className="qr-box">
            <img src={bridge.qrDataUrl} alt="WhatsApp QR Code" className="qr-img" />
            <div className="qr-steps">
              <strong>QR Code Scan Karne Ka Tareeqa:</strong>
              <ol>
                <li>Apne phone par <strong>WhatsApp</strong> open karein</li>
                <li>Menu (⋮) → <strong>Linked Devices</strong> par click karein</li>
                <li><strong>Link a Device</strong> dabayein aur ye QR code scan karein</li>
              </ol>
              <p className="muted" style={{ fontSize: 12, marginTop: 8, marginBottom: 0 }}>
                Scan karne ke baad aapka WhatsApp number khud dashboard se connect ho jaye ga.
              </p>
            </div>
          </div>
        )}

        {!isConnected && bridge.status === "connecting" && !bridge.qrDataUrl && (
          <div className="wa-meta-row">
            <span>QR code generate ho raha hai… 2–3 seconds wait karein.</span>
          </div>
        )}

        {isConnected && (
          <div className="wa-connected-bar">
            <div>
              <strong>🟢 Live Connected:</strong>{" "}
              {bridge.connectedUser?.name || "WhatsApp"} ({connectedPhone || "Linked"})
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={bridge.onlyOrders !== false}
                  disabled={bridgeBusy}
                  onChange={() => bridgeAction("toggleOnlyOrders")}
                />
                Ignore personal chats (Orders only)
              </label>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={bridge.autoReply}
                  disabled={bridgeBusy}
                  onChange={() => bridgeAction("toggleAutoReply")}
                />
                Auto-reply confirmation
              </label>
            </div>
          </div>
        )}

        {bridge.logs?.length > 0 && (
          <div className="wa-logs">
            <div className="wa-logs-title">Live WhatsApp Activity</div>
            {bridge.logs.slice(0, 6).map((l, idx) => (
              <div className="wa-log-row" key={`${l.time}-${idx}`}>
                <span className="muted">{l.time}</span>
                <span>{l.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="two-col">
        <div>
          <div className="wa-card">
            <div className="wa-card-top">
              <div>
                <span className={`tag ${connectedPhone ? "whatsapp" : "cancelled"}`}>
                  {connectedPhone ? "Active Shop WhatsApp" : "No Number Linked Yet"}
                </span>
                <h3 style={{ marginTop: 8, marginBottom: 4 }}>
                  {connectedPhone || "Scan QR above to link"}
                </h3>
                <div className="muted" style={{ fontSize: 13 }}>
                  {connectedPhone
                    ? "Customers is link par click karke direct order bhej sakte hain."
                    : "Jab aap QR scan karenge to aapka WhatsApp order link khud ban jaye ga."}
                </div>
              </div>
              {dynamicWaLink && (
                <a
                  className="btn success"
                  href={dynamicWaLink}
                  target="_blank"
                  rel="noreferrer"
                  style={{ textDecoration: "none" }}
                >
                  Open WhatsApp Chat
                </a>
              )}
            </div>

            {dynamicWaLink && (
              <div className="wa-meta-row">
                <div className="wa-meta-item">
                  <span className="muted">Customer Order Link</span>
                  <code>{dynamicWaLink}</code>
                </div>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => copyText("link", dynamicWaLink)}
                >
                  {copied === "link" ? "Copied!" : "Copy Link"}
                </button>
              </div>
            )}
          </div>

          <div className="wa-card" style={{ marginTop: 14 }}>
            <h3>Meta Cloud API Webhook (Optional)</h3>
            <div className="wa-meta-row">
              <div className="wa-meta-item">
                <span className="muted">Callback URL</span>
                <code>{webhookUrl}</code>
              </div>
              <button
                type="button"
                className="btn small"
                onClick={() => copyText("url", webhookUrl)}
              >
                {copied === "url" ? "Copied!" : "Copy URL"}
              </button>
            </div>

            <div className="wa-meta-row" style={{ marginTop: 10 }}>
              <div className="wa-meta-item">
                <span className="muted">Verify Token</span>
                <code>{config?.verifyToken || "smart_pos_webhook_verify"}</code>
              </div>
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  copyText("token", config?.verifyToken || "smart_pos_webhook_verify")
                }
              >
                {copied === "token" ? "Copied!" : "Copy Token"}
              </button>
            </div>
          </div>
        </div>

        <form className="wa-card" onSubmit={sendTestOrder}>
          <h3>Test Incoming WhatsApp Order</h3>
          <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
            Test order bhej kar dekhein ke message parse hokar Live Orders par kaise aata hai.
          </p>

          <div className="field">
            <label htmlFor="wa-from">Customer Phone</label>
            <input
              id="wa-from"
              type="tel"
              value={fromPhone}
              onChange={(e) => setFromPhone(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="wa-msg">WhatsApp Message</label>
            <textarea
              id="wa-msg"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          </div>

          {error && <div className="error">{error}</div>}
          {feedback && <div className="wa-success">{feedback}</div>}

          <button type="submit" className="btn primary" disabled={sending}>
            {sending ? "Sending…" : "Send Test Order"}
          </button>
        </form>
      </div>
    </section>
  );
}
