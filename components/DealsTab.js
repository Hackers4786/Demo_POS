"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

function DealCard({ deal, menu, onChanged, onError }) {
  const [price, setPrice] = useState(String(deal.dealPrice));
  const [busy, setBusy] = useState(false);
  const changed = price !== "" && Number(price) !== deal.dealPrice;

  const priceById = new Map(menu.map((m) => [String(m._id), m.price]));
  const regular = deal.items.reduce(
    (s, i) => s + (priceById.get(String(i.menuItemId)) ?? 0) * i.quantity,
    0
  );

  async function patch(body) {
    setBusy(true);
    onError("");
    try {
      await api(`/api/deals/${deal._id}`, { method: "PATCH", body });
      await onChanged();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    onError("");
    try {
      await api(`/api/deals/${deal._id}`, { method: "DELETE" });
      await onChanged();
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className={`deal-card ${deal.isActive ? "" : "inactive"}`}>
      <div className="deal-head">
        <h3>🏷️ {deal.title}</h3>
        <strong>{money(deal.dealPrice)}</strong>
      </div>
      <div className="deal-items">
        {deal.items.map((i) => `${i.quantity}× ${i.name}`).join(" + ")}
        {regular > 0 && <span> · regular price {money(regular)}</span>}
      </div>
      <div className="cell-actions">
        <input
          type="number"
          min="0"
          style={{ width: 130 }}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          aria-label={`Deal price for ${deal.title}`}
        />
        <button
          type="button"
          className="btn small primary"
          disabled={busy || !changed}
          onClick={() => patch({ dealPrice: Number(price) })}
        >
          Update Price
        </button>
        <label className="switch" style={{ marginLeft: "auto" }}>
          <input
            type="checkbox"
            checked={deal.isActive}
            disabled={busy}
            onChange={(e) => patch({ isActive: e.target.checked })}
          />
          {deal.isActive ? "Active" : "Inactive"}
        </label>
        <button
          type="button"
          className="icon-delete-btn"
          disabled={busy}
          onClick={remove}
          aria-label={`Delete ${deal.title}`}
          title={`Delete ${deal.title}`}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function DealsTab({ menu, deals, shopId, onChanged }) {
  const [title, setTitle] = useState("");
  const [dealPrice, setDealPrice] = useState("");
  const [qty, setQty] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selected = menu.filter((m) => qty[m._id] > 0);
  const regular = selected.reduce((s, m) => s + m.price * qty[m._id], 0);

  async function create(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/deals", {
        method: "POST",
        body: {
          shop: shopId,
          title,
          dealPrice: Number(dealPrice),
          items: selected.map((m) => ({ menuItemId: m._id, quantity: qty[m._id] })),
        },
      });
      setTitle("");
      setDealPrice("");
      setQty({});
      await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const setQ = (id, v) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(99, v)) }));

  async function remove() {
    setBusy(true);
    onError("");
    try {
      await api(`/api/deals/${deal._id}`, { method: "DELETE" });
      await onChanged();
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Deals</h2>
      <div className="two-col">
        <form onSubmit={create}>
          <h3>Create a deal</h3>
          <div className="row">
            <div className="field" style={{ flex: 2 }}>
              <label htmlFor="d-title">Deal title</label>
              <input id="d-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Family Deal" required />
            </div>
            <div className="field">
              <label htmlFor="d-price">Deal price (Rs)</label>
              <input id="d-price" type="number" min="0" value={dealPrice} onChange={(e) => setDealPrice(e.target.value)} required />
            </div>
          </div>

          <div className="field">
            <label>Included items</label>
            {menu.length === 0 ? (
              <div className="empty">Add menu items first.</div>
            ) : (
              <div className="pick-list">
                {menu.map((m) => (
                  <div key={m._id} className={`pick ${qty[m._id] > 0 ? "on" : ""}`}>
                    <div>
                      <div className="name">{m.name}</div>
                      <div className="muted">{money(m.price)}</div>
                    </div>
                    <div className="stepper">
                      <button type="button" onClick={() => setQ(m._id, (qty[m._id] || 0) - 1)}>−</button>
                      <span>{qty[m._id] || 0}</span>
                      <button type="button" onClick={() => setQ(m._id, (qty[m._id] || 0) + 1)}>+</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selected.length > 0 && (
            <div className="muted" style={{ marginBottom: 10 }}>
              Regular price of selected items: <strong>{money(regular)}</strong>
            </div>
          )}
          {error && <div className="error">{error}</div>}
          <button type="submit" className="btn primary" disabled={busy || selected.length === 0}>
            {busy ? "Creating…" : "+ Create deal"}
          </button>
        </form>

        <div>
          <h3>Existing deals</h3>
          {deals.length === 0 ? (
            <div className="empty">No deals yet.</div>
          ) : (
            deals.map((d) => (
              <DealCard key={`${d._id}-${d.updatedAt}`} deal={d} menu={menu} onChanged={onChanged} onError={setError} />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
