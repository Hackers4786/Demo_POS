"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

function MenuRow({ item, onChanged, onError }) {
  const [price, setPrice] = useState(String(item.price));
  const [stock, setStock] = useState(String(item.stock ?? 25));
  const [busy, setBusy] = useState(false);
  const priceChanged = price !== "" && Number(price) !== item.price;
  const stockNum = item.stock ?? 25;
  const lowAt = item.lowStockAt ?? 5;
  const stockChanged = stock !== "" && Number(stock) !== stockNum;
  const isOut = stockNum <= 0;
  const isLow = !isOut && stockNum <= lowAt;

  async function patch(body) {
    setBusy(true);
    onError("");
    try {
      await api(`/api/menu/${item._id}`, { method: "PATCH", body });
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
      await api(`/api/menu/${item._id}`, { method: "DELETE" });
      await onChanged();
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  }

  return (
    <tr className={item.isAvailable ? "" : "dim"}>
      <td>
        <strong>{item.name}</strong>
        <div className="muted" style={{ fontSize: 12 }}>
          current {money(item.price)}
        </div>
      </td>
      <td>
        <div className="cell-actions">
          <input
            type="number"
            min="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            aria-label={`Price for ${item.name}`}
          />
          <button
            type="button"
            className="btn small primary"
            disabled={busy || !priceChanged}
            onClick={() => patch({ price: Number(price) })}
          >
            Update
          </button>
        </div>
      </td>
      <td>
        <div className="cell-actions">
          <input
            type="number"
            min="0"
            style={{ width: 78 }}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            aria-label={`Stock for ${item.name}`}
          />
          <button
            type="button"
            className="btn small"
            disabled={busy || !stockChanged}
            onClick={() => patch({ stock: Number(stock) })}
          >
            Save
          </button>
          <span className={`tag ${isOut ? "review" : isLow ? "pending" : "completed"}`}>
            {isOut ? "Out" : isLow ? "Low" : "OK"}
          </span>
        </div>
      </td>
      <td>
        <label className="switch">
          <input
            type="checkbox"
            checked={item.isAvailable}
            disabled={busy}
            onChange={(e) => patch({ isAvailable: e.target.checked })}
          />
          {item.isAvailable ? "Available" : "Unavailable"}
        </label>
      </td>
      <td className="td-delete">
        <button
          type="button"
          className="icon-delete-btn"
          disabled={busy}
          onClick={remove}
          aria-label={`Delete ${item.name}`}
          title={`Delete ${item.name}`}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
          </svg>
        </button>
      </td>
    </tr>
  );
}

export default function MenuTab({ menu, shopId, onChanged }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("25");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const filteredMenu = q
    ? menu.filter((m) => (m.name || "").toLowerCase().includes(q))
    : menu;
  const availableCount = menu.filter((m) => m.isAvailable).length;
  const lowStockItems = menu.filter((m) => (m.stock ?? 25) <= (m.lowStockAt ?? 5));

  async function add(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/menu", {
        method: "POST",
        body: { name, price: Number(price), stock: Number(stock || 0), shop: shopId },
      });
      setName("");
      setPrice("");
      setStock("25");
      await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    onError("");
    try {
      await api(`/api/menu/${item._id}`, { method: "DELETE" });
      await onChanged();
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-head-row">
        <div>
          <h2 style={{ marginBottom: 4 }}>Products & Prices</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {menu.length} total items · {availableCount} in stock
          </p>
        </div>
        <input
          type="search"
          className="search-input"
          placeholder="Search products…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search products"
        />
      </div>

      {lowStockItems.length > 0 && (
        <div className="low-stock-banner">
          <strong>⚠ Low Stock Alert ({lowStockItems.length} item{lowStockItems.length === 1 ? "" : "s"}):</strong>{" "}
          {lowStockItems.map((i) => `${i.name} (${i.stock ?? 0} left)`).join(" · ")}
        </div>
      )}

      <form onSubmit={add} style={{ marginBottom: 24 }}>
        <h3>Add new product</h3>
        <div className="row">
          <div className="field" style={{ flex: 2 }}>
            <label htmlFor="mi-name">Item name</label>
            <input id="mi-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Panadol Extra / Fresh Milk 1L" required />
          </div>
          <div className="field">
            <label htmlFor="mi-price">Price (Rs)</label>
            <input id="mi-price" type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="mi-stock">Stock Qty</label>
            <input id="mi-stock" type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} required />
          </div>
          <div className="field" style={{ justifyContent: "flex-end", flex: "0 0 auto" }}>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "Adding…" : "+ Add item"}
            </button>
          </div>
        </div>
      </form>

      {error && <div className="error">{error}</div>}

      {filteredMenu.length === 0 ? (
        <div className="empty">
          {menu.length === 0 ? "No products yet. Add your first item above." : "No matching products found."}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Availability</th>
                <th className="td-delete" aria-label="Delete" />
              </tr>
            </thead>
            <tbody>
              {filteredMenu.map((m) => (
                <MenuRow key={`${m._id}-${m.updatedAt}`} item={m} onChanged={onChanged} onError={setError} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted" style={{ fontSize: 13, marginTop: 14 }}>
        Changing a price only affects new orders — past orders keep the amount they were created with.
      </p>
    </section>
  );
}
