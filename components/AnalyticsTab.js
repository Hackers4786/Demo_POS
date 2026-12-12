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

export default function AnalyticsTab({ shopId, shopName, refreshKey, onNotify }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = shopId && shopId !== "all" ? `?shop=${encodeURIComponent(shopId)}` : "";
      const r = await api(`/api/analytics${qs}`);
      setReport(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  function exportCsv() {
    if (!report?.orders?.length) return;
    const headers = ["Date", "Source", "Customer Phone", "Items", "Amount (Rs)", "Status"];
    const rows = report.orders.map((o) => [
      new Date(o.createdAt).toLocaleString("en-PK"),
      o.source,
      o.customerPhone || "",
      `"${String(o.itemsSummary || "").replace(/"/g, '""')}"`,
      o.totalAmount,
      o.status,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(shopName || "pos").toLowerCase().replace(/\s+/g, "-")}-sales-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.("Sales report CSV downloaded!");
  }

  if (loading && !report) {
    return (
      <section className="panel">
        <div className="empty">Loading sales analytics…</div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="panel">
        <div className="error">{error}</div>
      </section>
    );
  }

  const { last7Days = [], summary = {}, topCustomers = [] } = report || {};
  const maxDay = Math.max(...last7Days.map((d) => d.totalEarned), 1);
  const waPct = summary.totalOrders
    ? Math.round((summary.whatsappOrders / summary.totalOrders) * 100)
    : 0;
  const manualPct = summary.totalOrders ? 100 - waPct : 0;

  return (
    <section className="panel">
      <div className="panel-head-row">
        <div>
          <h2 style={{ marginBottom: 4 }}>Sales Analytics & Reports</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            7-day performance overview for <strong>{shopName}</strong>
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn small" onClick={load}>
            ↻ Refresh
          </button>
          <button
            type="button"
            className="btn small primary"
            onClick={exportCsv}
            disabled={!report?.orders?.length}
          >
            ⬇ Export Excel / CSV
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card accent-green">
          <span className="kpi-label">7-Day Total Sales</span>
          <strong>{money(summary.totalRevenue7d || 0)}</strong>
          <small>Today: {money(summary.todayRevenue || 0)}</small>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Avg. Order Value</span>
          <strong>{money(summary.avgOrderValue || 0)}</strong>
          <small>{summary.completedOrders || 0} completed orders</small>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">WhatsApp Share</span>
          <strong>{waPct}%</strong>
          <small>
            {summary.whatsappOrders || 0} WhatsApp · {summary.manualOrders || 0} Counter
          </small>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Completion Rate</span>
          <strong>{summary.completionRate || 0}%</strong>
          <small>{summary.pendingOrders || 0} currently pending</small>
        </div>
      </div>

      <div className="two-col" style={{ marginTop: 20 }}>
        <div className="chart-card">
          <div className="chart-head">
            <h3>7-Day Revenue Trend</h3>
            <span className="muted" style={{ fontSize: 12 }}>PKR (Rs)</span>
          </div>

          <div className="bar-chart">
            {last7Days.map((d, idx) => {
              const heightPct = Math.max(6, Math.round((d.totalEarned / maxDay) * 100));
              const isToday = idx === last7Days.length - 1;
              return (
                <div className="bar-col" key={d.date} title={`${d.date}: ${money(d.totalEarned)} (${d.completedCount} orders)`}>
                  <span className="bar-val">{d.totalEarned >= 1000 ? `${(d.totalEarned / 1000).toFixed(1)}k` : d.totalEarned}</span>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${isToday ? "today" : ""}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className={`bar-label ${isToday ? "today" : ""}`}>
                    {isToday ? "Today" : d.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="split-box">
            <div className="split-head">
              <span>Order Channels</span>
              <span className="muted">WhatsApp {waPct}% · Counter {manualPct}%</span>
            </div>
            <div className="split-track">
              <div className="split-wa" style={{ width: `${waPct}%` }} />
              <div className="split-manual" style={{ width: `${manualPct}%` }} />
            </div>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-head">
            <h3>Top Customers</h3>
            <span className="muted" style={{ fontSize: 12 }}>By total spend</span>
          </div>

          {topCustomers.length === 0 ? (
            <div className="empty">No customer phone records yet.</div>
          ) : (
            <div className="customer-list">
              {topCustomers.map((c) => {
                const waNum = normalizeWaPhone(c.phone);
                return (
                  <div className="customer-row" key={c.phone}>
                    <div>
                      <div className="customer-phone">{c.phone}</div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {c.orders} order{c.orders === 1 ? "" : "s"}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <strong>{money(c.totalSpent)}</strong>
                      {waNum && (
                        <a
                          href={`https://wa.me/${waNum}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn small"
                          style={{ textDecoration: "none" }}
                          title="Message on WhatsApp"
                        >
                          💬
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
