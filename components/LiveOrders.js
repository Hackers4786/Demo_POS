"use client";

import { useState } from "react";
import { money, timeOf } from "@/lib/format";

const FILTERS = [
  ["all", "All"],
  ["pending", "Pending"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
];

function ReviewAmount({ order, onSave, disabled }) {
  const [val, setVal] = useState(order.totalAmount ? String(order.totalAmount) : "");
  return (
    <div className="inline-edit">
      <input
        type="number"
        min="0"
        placeholder="Set amount"
        value={val}
        onChange={(e) => setVal(e.target.value)}
      />
      <button
        type="button"
        className="btn small"
        disabled={disabled || val === ""}
        onClick={() => onSave(order._id, Number(val))}
      >
        Save
      </button>
    </div>
  );
}

function OrderCard({ order, fresh, busy, onComplete, onCancel, onSetAmount, onPrint }) {
  const [editingPrice, setEditingPrice] = useState(false);
  const isWa = order.source === "whatsapp";
  const pending = order.status === "pending";
  return (
    <article className={`order ${order.status} ${fresh ? "fresh" : ""}`}>
      <div className="order-top">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <span className={`tag ${order.source}`}>{isWa ? "WhatsApp" : "Manual"}</span>
          <span className={`tag ${order.status}`}>{order.status}</span>
          {order.paymentType === "udhaar" && <span className="tag pending">Udhaar</span>}
          {order.needsReview && pending && <span className="tag review">needs review</span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="muted">{timeOf(order.createdAt)}</span>
          <button
            type="button"
            className="btn small"
            onClick={() => onPrint(order)}
            title="View / Print Bill or Send on WhatsApp"
          >
            🖨️ Bill
          </button>
        </div>
      </div>

      {order.customerPhone && <div className="muted">📞 {order.customerPhone}</div>}
      <div className="items">{order.itemsSummary}</div>
      {isWa && order.rawMessage && (
        <div className="preview">
          “{order.rawMessage.length > 140 ? order.rawMessage.slice(0, 140) + "…" : order.rawMessage}”
        </div>
      )}
      {!isWa && order.notes && <div className="preview">📝 {order.notes}</div>}
      {(Number(order.discount || 0) > 0 || Number(order.deliveryFee || 0) > 0) && (
        <div className="muted" style={{ fontSize: 12 }}>
          {Number(order.discount || 0) > 0 && `Discount: -${money(order.discount)} `}
          {Number(order.deliveryFee || 0) > 0 && `· Delivery: +${money(order.deliveryFee)}`}
        </div>
      )}

      <div className="order-bottom">
        {pending && (order.needsReview || editingPrice) ? (
          <ReviewAmount
            key={`${order.updatedAt}-${editingPrice}`}
            order={order}
            onSave={async (id, amt) => {
              await onSetAmount(id, amt);
              setEditingPrice(false);
            }}
            disabled={busy}
          />
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="amount">{money(order.totalAmount)}</span>
            {pending && (
              <button
                type="button"
                className="btn small"
                onClick={() => setEditingPrice(true)}
                title="Edit price & send updated amount on WhatsApp"
              >
                ✎ Price
              </button>
            )}
          </div>
        )}
        {pending && (
          <div className="actions">
            <button
              type="button"
              className="btn small danger"
              disabled={busy}
              onClick={() => onCancel(order)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn success"
              disabled={busy}
              onClick={() => onComplete(order)}
            >
              {busy ? "…" : "Complete Order"}
            </button>
          </div>
        )}
        {order.status === "completed" && order.completedAt && (
          <span className="muted">done {timeOf(order.completedAt)}</span>
        )}
      </div>
    </article>
  );
}

export default function LiveOrders({
  orders,
  filter,
  setFilter,
  fresh,
  onComplete,
  onCancel,
  onSetAmount,
  onPrint,
}) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const run = (id, fn) => async (...args) => {
    setBusyId(id);
    setError("");
    try {
      await fn(...args);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const counts = {
    all: orders.length,
    pending: orders.filter((o) => o.status === "pending").length,
    completed: orders.filter((o) => o.status === "completed").length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
  };
  const statusFiltered = filter === "all" ? orders : orders.filter((o) => o.status === filter);
  const q = query.trim().toLowerCase();
  const shown = q
    ? statusFiltered.filter(
        (o) =>
          (o.itemsSummary || "").toLowerCase().includes(q) ||
          (o.customerPhone || "").toLowerCase().includes(q) ||
          (o.rawMessage || "").toLowerCase().includes(q) ||
          (o.notes || "").toLowerCase().includes(q)
      )
    : statusFiltered;

  const handleComplete = (order) => {
    if (order.totalAmount === 0 && !window.confirm("This order's amount is Rs 0. Complete it anyway?")) return;
    return run(order._id, onComplete)(order._id);
  };
  const handleCancel = (order) => {
    if (!window.confirm("Cancel this order? It will not be added to today's earnings.")) return;
    return run(order._id, onCancel)(order._id);
  };
  const handleSetAmount = (id, amount) => run(id, onSetAmount)(id, amount);

  return (
    <section className="panel">
      <div className="panel-head-row">
        <h2 style={{ margin: 0 }}>Live Orders</h2>
        <input
          type="search"
          className="search-input"
          placeholder="Search phone, item, or message…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search orders"
        />
      </div>
      <div className="filters">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`chip ${filter === key ? "active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label} ({counts[key]})
          </button>
        ))}
      </div>

      {error && <div className="error">{error}</div>}

      {shown.length === 0 ? (
        <div className="empty">
          {filter === "all" ? "No orders yet. New WhatsApp orders will appear here." : `No ${filter} orders.`}
        </div>
      ) : (
        <div className="orders">
          {shown.map((o) => (
            <OrderCard
              key={o._id}
              order={o}
              fresh={fresh.has(o._id)}
              busy={busyId === o._id}
              onComplete={handleComplete}
              onCancel={handleCancel}
              onSetAmount={handleSetAmount}
              onPrint={onPrint}
            />
          ))}
        </div>
      )}
    </section>
  );
}
