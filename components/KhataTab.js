"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

function normalizeWaPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return "92" + digits.slice(1);
  return digits;
}

export default function KhataTab({ shopId, shopName, refreshKey, onNotify }) {
  const [data, setData] = useState({ customers: [], totalReceivable: 0, entries: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [type, setType] = useState("udhaar");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = shopId && shopId !== "all" ? `?shop=${encodeURIComponent(shopId)}` : "";
      const r = await api(`/api/khata${qs}`);
      setData(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function addEntry(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/khata", {
        method: "POST",
        body: {
          shop: shopId,
          customerName,
          customerPhone,
          type,
          amount: Number(amount),
          note,
        },
      });
      setCustomerName("");
      setCustomerPhone("");
      setAmount("");
      setNote("");
      await load();
      onNotify?.(type === "payment" ? "Payment (Wasooli) recorded!" : "Udhaar entry added!");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function quickReceive(c) {
    const raw = window.prompt(
      `Receive payment from ${c.customerName || c.customerPhone} (Baqaya: ${money(c.balance)}):`,
      String(c.balance)
    );
    if (!raw) return;
    const amt = Number(raw);
    if (!Number.isFinite(amt) || amt <= 0) return;
    setBusy(true);
    try {
      await api("/api/khata", {
        method: "POST",
        body: {
          shop: c.shop || shopId,
          customerName: c.customerName,
          customerPhone: c.customerPhone,
          type: "payment",
          amount: amt,
          note: "Payment received (Wasooli)",
        },
      });
      await load();
      onNotify?.(`Received ${money(amt)} from ${c.customerName || c.customerPhone}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendReminder(c) {
    setBusy(true);
    try {
      const res = await api("/api/khata", {
        method: "POST",
        body: {
          action: "remind",
          shop: c.shop || shopId,
          customerName: c.customerName,
          customerPhone: c.customerPhone,
          balance: c.balance,
        },
      });
      if (res.whatsappSent) {
        onNotify?.(`WhatsApp payment reminder sent to ${c.customerPhone}!`);
      } else {
        // Fallback: open wa.me link if bridge isn't connected
        const waNum = normalizeWaPhone(c.customerPhone);
        const text = encodeURIComponent(
          `*${shopName || "Smart POS"} — Payment Reminder*\n` +
            `Assalam-o-Alaikum${c.customerName ? ` ${c.customerName}` : ""},\n` +
            `Aapka baqaya Khata / Udhaar balance: *${money(c.balance)}*.\n` +
            `Barah-e-karam jald adaigi kar dein. Shukriya!`
        );
        if (waNum) window.open(`https://wa.me/${waNum}?text=${text}`, "_blank");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const q = query.trim().toLowerCase();
  const shownCustomers = q
    ? data.customers.filter(
        (c) =>
          (c.customerName || "").toLowerCase().includes(q) ||
          (c.customerPhone || "").toLowerCase().includes(q)
      )
    : data.customers;

  return (
    <section className="panel">
      <div className="panel-head-row">
        <div>
          <h2 style={{ marginBottom: 4 }}>Customer Khata / Udhaar Book</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Track customer credit (Udhaar), receive payments (Wasooli), and send WhatsApp reminders.
          </p>
        </div>
        <input
          type="search"
          className="search-input"
          placeholder="Search customer name or phone…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="kpi-grid" style={{ marginBottom: 18 }}>
        <div className="kpi-card" style={{ background: "var(--amber-bg)", borderColor: "transparent" }}>
          <span className="kpi-label">Total Baqaya (Receivable)</span>
          <strong style={{ color: "var(--amber)" }}>{money(data.totalReceivable || 0)}</strong>
          <small>{data.customers.filter((c) => c.balance > 0).length} customers with balance</small>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total Khata Customers</span>
          <strong>{data.customers.length}</strong>
          <small>{data.entries.length} ledger entries</small>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="two-col">
        <div>
          <h3>Customer Balances</h3>
          {loading && !data.customers.length ? (
            <div className="empty">Loading khata book…</div>
          ) : shownCustomers.length === 0 ? (
            <div className="empty">No khata customers yet. Add an Udhaar entry on the right.</div>
          ) : (
            <div className="customer-list">
              {shownCustomers.map((c) => (
                <div className="khata-card" key={c.customerPhone}>
                  <div className="khata-top">
                    <div>
                      <strong>{c.customerName || "Customer"}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>📞 {c.customerPhone}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="muted" style={{ fontSize: 11, textTransform: "uppercase" }}>Baqaya</div>
                      <strong
                        style={{
                          fontSize: 18,
                          color: c.balance > 0 ? "var(--amber)" : "var(--green)",
                        }}
                      >
                        {money(c.balance)}
                      </strong>
                    </div>
                  </div>
                  <div className="khata-meta muted">
                    <span>Total Udhaar: {money(c.totalUdhaar)}</span>
                    <span>Paid: {money(c.totalPaid)}</span>
                  </div>
                  {c.balance > 0 && (
                    <div className="cell-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn small success"
                        disabled={busy}
                        onClick={() => quickReceive(c)}
                      >
                        ✓ Receive Payment
                      </button>
                      <button
                        type="button"
                        className="btn small"
                        disabled={busy}
                        onClick={() => sendReminder(c)}
                      >
                        📲 WhatsApp Reminder
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form className="wa-card" onSubmit={addEntry}>
          <h3>New Khata Entry</h3>
          <div className="field">
            <label>Entry Type</label>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className={`chip ${type === "udhaar" ? "active" : ""}`}
                onClick={() => setType("udhaar")}
                style={{ flex: 1 }}
              >
                + Udhaar (Credit)
              </button>
              <button
                type="button"
                className={`chip ${type === "payment" ? "active" : ""}`}
                onClick={() => setType("payment")}
                style={{ flex: 1 }}
              >
                ✓ Payment (Wasooli)
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="kh-name">Customer Name</label>
            <input
              id="kh-name"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Haji Rashid"
            />
          </div>

          <div className="field">
            <label htmlFor="kh-phone">Customer Phone</label>
            <input
              id="kh-phone"
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="e.g. 0300-1234567"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="kh-amt">Amount (Rs)</label>
            <input
              id="kh-amt"
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="kh-note">Note / Detail</label>
            <input
              id="kh-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Monthly medicines / 2L daily milk"
            />
          </div>

          <button type="submit" className="btn primary" disabled={busy} style={{ width: "100%" }}>
            {busy ? "Saving…" : type === "udhaar" ? "Save Udhaar" : "Save Payment"}
          </button>
        </form>
      </div>
    </section>
  );
}
