"use client";

import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

function Stepper({ value, onChange }) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(0, value - 1))} aria-label="decrease">
        −
      </button>
      <span>{value}</span>
      <button type="button" onClick={() => onChange(Math.min(99, value + 1))} aria-label="increase">
        +
      </button>
    </div>
  );
}

export default function ManualOrder({ menu, deals, shopId, onCreated }) {
  const [itemQty, setItemQty] = useState({});
  const [dealQty, setDealQty] = useState({});
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [override, setOverride] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  const availableItems = menu.filter((m) => m.isAvailable);
  const activeDeals = deals.filter((d) => d.isActive);

  const lines = useMemo(() => {
    const out = [];
    for (const m of availableItems) {
      if (itemQty[m._id] > 0) out.push({ key: m._id, name: m.name, qty: itemQty[m._id], price: m.price });
    }
    for (const d of activeDeals) {
      if (dealQty[d._id] > 0) out.push({ key: d._id, name: d.title, qty: dealQty[d._id], price: d.dealPrice });
    }
    return out;
  }, [availableItems, activeDeals, itemQty, dealQty]);

  const calcTotal = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const finalTotal = override !== "" ? Number(override) : calcTotal;

  const setItem = (id, v) => setItemQty((q) => ({ ...q, [id]: v }));
  const setDeal = (id, v) => setDealQty((q) => ({ ...q, [id]: v }));

  async function submit(e) {
    e.preventDefault();
    setError("");
    setOk("");
    setBusy(true);
    try {
      await api("/api/orders/manual", {
        method: "POST",
        body: {
          shop: shopId,
          items: availableItems
            .filter((m) => itemQty[m._id] > 0)
            .map((m) => ({ menuItemId: m._id, quantity: itemQty[m._id] })),
          deals: activeDeals
            .filter((d) => dealQty[d._id] > 0)
            .map((d) => ({ dealId: d._id, quantity: dealQty[d._id] })),
          customerPhone: phone,
          notes,
          ...(override !== "" ? { totalAmount: Number(override) } : {}),
        },
      });
      setItemQty({});
      setDealQty({});
      setPhone("");
      setNotes("");
      setOverride("");
      setOk("Order created and added to Pending.");
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Manual Order</h2>
      <form className="two-col" onSubmit={submit}>
        <div>
          <h3>Menu items</h3>
          {availableItems.length === 0 ? (
            <div className="empty">No available menu items. Add some in “Menu & Prices”.</div>
          ) : (
            <div className="pick-list">
              {availableItems.map((m) => (
                <div key={m._id} className={`pick ${itemQty[m._id] > 0 ? "on" : ""}`}>
                  <div>
                    <div className="name">{m.name}</div>
                    <div className="muted">{money(m.price)}</div>
                  </div>
                  <Stepper value={itemQty[m._id] || 0} onChange={(v) => setItem(m._id, v)} />
                </div>
              ))}
            </div>
          )}

          <h3 style={{ marginTop: 20 }}>Active deals</h3>
          {activeDeals.length === 0 ? (
            <div className="empty">No active deals.</div>
          ) : (
            <div className="pick-list">
              {activeDeals.map((d) => (
                <div key={d._id} className={`pick ${dealQty[d._id] > 0 ? "on" : ""}`}>
                  <div>
                    <div className="name">🏷️ {d.title}</div>
                    <div className="muted">
                      {d.items.map((i) => `${i.quantity}× ${i.name}`).join(" + ")} · {money(d.dealPrice)}
                    </div>
                  </div>
                  <Stepper value={dealQty[d._id] || 0} onChange={(v) => setDeal(d._id, v)} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="summary">
          <h3>Order summary</h3>
          {lines.length === 0 ? (
            <div className="muted">Nothing selected yet.</div>
          ) : (
            lines.map((l) => (
              <div className="line" key={l.key}>
                <span>
                  {l.qty}× {l.name}
                </span>
                <span>{money(l.qty * l.price)}</span>
              </div>
            ))
          )}
          <div className="total">
            <span>Total</span>
            <span>{money(finalTotal)}</span>
          </div>
          {override !== "" && (
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              Custom total applied (calculated: {money(calcTotal)})
            </div>
          )}

          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="mo-phone">Customer phone (optional)</label>
            <input id="mo-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="mo-notes">Notes (optional)</label>
            <textarea id="mo-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="mo-override">Custom total (optional)</label>
            <input
              id="mo-override"
              type="number"
              min="0"
              placeholder="Leave empty to use calculated total"
              value={override}
              onChange={(e) => setOverride(e.target.value)}
            />
          </div>

          {error && <div className="error">{error}</div>}
          {ok && <div className="muted" style={{ color: "var(--green)", marginBottom: 8 }}>{ok}</div>}
          <button type="submit" className="btn primary" style={{ width: "100%" }} disabled={busy || lines.length === 0}>
            {busy ? "Creating…" : "+ Create Pending Order"}
          </button>
        </div>
      </form>
    </section>
  );
}
