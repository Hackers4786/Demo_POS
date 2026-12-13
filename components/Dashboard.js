"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { playChime, unlockAudio } from "@/lib/chime";
import { money } from "@/lib/format";
import { getShopInfo } from "@/lib/shops";
import Header from "./Header";
import Sidebar from "./Sidebar";
import LiveOrders from "./LiveOrders";
import ManualOrder from "./ManualOrder";
import MenuTab from "./MenuTab";
import DealsTab from "./DealsTab";
import WhatsAppTab from "./WhatsAppTab";
import AnalyticsTab from "./AnalyticsTab";
import KhataTab from "./KhataTab";
import SettingsTab from "./SettingsTab";
import ReceiptModal from "./ReceiptModal";

const POLL_MS = 4000;

export default function Dashboard({ shopId = "all" }) {
  const shopInfo = getShopInfo(shopId);
  const [shopSetting, setShopSetting] = useState(null);
  const shopName = shopSetting?.shopName || shopInfo.shopName;
  const shopQs = shopId && shopId !== "all" ? `?shop=${encodeURIComponent(shopId)}` : "";

  const [tab, setTab] = useState("orders");
  const [filter, setFilter] = useState("all");
  const [data, setData] = useState({
    sale: { totalEarned: 0, completedCount: 0 },
    pendingCount: 0,
    orders: [],
  });
  const [loaded, setLoaded] = useState(false);
  const [connError, setConnError] = useState("");
  const [menu, setMenu] = useState([]);
  const [deals, setDeals] = useState([]);
  const [soundOn, setSoundOn] = useState(true);
  const [alerts, setAlerts] = useState([]);
  const [fresh, setFresh] = useState(() => new Set());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [toast, setToast] = useState("");
  const [analyticsKey, setAnalyticsKey] = useState(0);
  const [connectedPhone, setConnectedPhone] = useState("");

  const toastTimer = useRef(null);
  const notify = useCallback((msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("pos.theme");
      if (savedTheme === "dark") {
        setDarkMode(true);
        document.documentElement.dataset.theme = "dark";
      }
    } catch {}
  }, []);

  function toggleDarkMode() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("pos.theme", next ? "dark" : "light");
    } catch {}
  }

  const seen = useRef(new Set());
  const initDone = useRef(false);
  const soundRef = useRef(true);

  // ---- sound preference + audio unlock (browsers need a first click) ----
  useEffect(() => {
    try {
      const saved = localStorage.getItem("pos.sound");
      if (saved !== null) {
        setSoundOn(saved === "1");
        soundRef.current = saved === "1";
      }
    } catch {}
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    soundRef.current = next;
    try {
      localStorage.setItem("pos.sound", next ? "1" : "0");
    } catch {}
    if (next) playChime(); // preview + unlocks audio
  }

  // ---- polling ----
  const poll = useCallback(async () => {
    try {
      const d = await api(`/api/dashboard${shopQs}`);
      const newWhatsApp = [];
      if (!initDone.current) {
        d.orders.forEach((o) => seen.current.add(o._id)); // don't alert for existing orders
        initDone.current = true;
      } else {
        for (const o of d.orders) {
          if (!seen.current.has(o._id)) {
            seen.current.add(o._id);
            if (o.source === "whatsapp") newWhatsApp.push(o);
          }
        }
      }
      setData(d);
      setLoaded(true);
      setConnError("");

      if (newWhatsApp.length) {
        setAlerts((a) => [...newWhatsApp.map((o) => ({ id: o._id, order: o })), ...a].slice(0, 4));
        setFresh((f) => {
          const n = new Set(f);
          newWhatsApp.forEach((o) => n.add(o._id));
          return n;
        });
        if (soundRef.current) playChime();
        newWhatsApp.forEach((o) =>
          setTimeout(() => {
            setAlerts((a) => a.filter((x) => x.id !== o._id));
            setFresh((f) => {
              const n = new Set(f);
              n.delete(o._id);
              return n;
            });
          }, 20000)
        );
      }
    } catch (e) {
      setConnError(e.message);
    }
  }, [shopQs]);

  useEffect(() => {
    seen.current = new Set();
    initDone.current = false;
    setLoaded(false);
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  }, [poll]);

  const loadMenu = useCallback(async () => {
    const r = await api(`/api/menu${shopQs}`);
    setMenu(r.items);
  }, [shopQs]);
  const loadDeals = useCallback(async () => {
    const r = await api(`/api/deals${shopQs}`);
    setDeals(r.deals);
  }, [shopQs]);

  useEffect(() => {
    loadMenu().catch(() => {});
    loadDeals().catch(() => {});
    api(`/api/settings${shopQs}`)
      .then((r) => setShopSetting(r.setting || null))
      .catch(() => setShopSetting(null));
    api("/api/whatsapp/bridge")
      .then((b) => {
        if (b.status === "connected" && b.connectedUser?.phone) {
          setConnectedPhone(b.connectedUser.phone);
        }
      })
      .catch(() => {});
  }, [loadMenu, loadDeals, shopQs]);

  // Show pending count in the browser tab title
  useEffect(() => {
    document.title = `${data.pendingCount ? `(${data.pendingCount}) ` : ""}${shopName}`;
  }, [data.pendingCount, shopName]);

  const resetAllDemoShops = async () => {
    setLoadingDemo(true);
    try {
      await api("/api/demo/load", { method: "POST", body: {} });
      seen.current = new Set();
      initDone.current = false;
      setAlerts([]);
      setFresh(new Set());
      setAnalyticsKey((k) => k + 1);
      await Promise.all([poll(), loadMenu(), loadDeals()]);
      notify("All 5 shop dashboards seeded with demo data!");
    } finally {
      setLoadingDemo(false);
    }
  };

  // ---- order actions ----
  function applyResult(r, wasPending) {
    setData((prev) => {
      const orders = prev.orders.map((o) => (o._id === r.order._id ? r.order : o));
      return {
        ...prev,
        orders,
        sale: r.sale ?? prev.sale,
        pendingCount: Math.max(0, prev.pendingCount - (wasPending && r.order.status !== "pending" ? 1 : 0)),
      };
    });
    poll(); // reconcile with the server
  }

  const wasPending = (id) => data.orders.find((o) => o._id === id)?.status === "pending";

  const completeOrder = async (id) => {
    const pending = wasPending(id);
    const res = await api(`/api/orders/${id}/complete`, { method: "PATCH" });
    applyResult(res, pending);
    setAnalyticsKey((k) => k + 1);
    notify(res.whatsappSent ? "Order completed & WhatsApp sent!" : "Order marked completed!");
  };
  const cancelOrder = async (id) => {
    const pending = wasPending(id);
    const res = await api(`/api/orders/${id}/cancel`, { method: "PATCH" });
    applyResult(res, pending);
    setAnalyticsKey((k) => k + 1);
    notify(res.whatsappSent ? "Order cancelled & WhatsApp sent!" : "Order cancelled.");
  };
  const setAmount = async (id, totalAmount) => {
    const res = await api(`/api/orders/${id}`, { method: "PATCH", body: { totalAmount } });
    applyResult(res, false);
    notify(res.whatsappSent ? "Price saved & sent on WhatsApp!" : "Order amount updated.");
  };

  const openAlert = () => {
    setTab("orders");
    setFilter("pending");
    setAlerts([]);
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={tab}
        onSelectTab={setTab}
        pendingCount={data.pendingCount}
        menuCount={menu.length}
        dealsCount={deals.filter((d) => d.isActive !== false).length}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        isOnline={!connError}
        shopName={shopName}
        shopId={shopId}
        loadingDemo={loadingDemo}
        onResetDemo={resetAllDemoShops}
        connectedPhone={connectedPhone}
      />

      <div className="app-content">
        <Header
          sale={data.sale}
          pendingCount={data.pendingCount}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          onTestSound={() => {
            unlockAudio();
            playChime();
            notify("Bell sound tested at full volume!");
          }}
          onOpenMenu={() => setMobileMenuOpen(true)}
          darkMode={darkMode}
          onToggleDark={toggleDarkMode}
        />

        {connError && (
          <div className="offline">⚠ Can’t reach the server ({connError}). Retrying…</div>
        )}

        {alerts.length > 0 && (
          <div className="alerts" role="alert" aria-live="assertive">
            {alerts.map(({ id, order }) => (
              <div className="alert" key={id}>
                <span style={{ fontSize: 24 }}>💬</span>
                <div className="msg">
                  <strong>New WhatsApp order{order.customerPhone ? ` from ${order.customerPhone}` : ""}</strong>
                  <span>
                    {order.itemsSummary} · {money(order.totalAmount)}
                    {order.needsReview ? " · needs review" : ""}
                  </span>
                </div>
                <button type="button" className="btn small" onClick={openAlert}>
                  View
                </button>
                <button
                  type="button"
                  className="btn small"
                  aria-label="Dismiss"
                  onClick={() => setAlerts((a) => a.filter((x) => x.id !== id))}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <main className="main">
          {tab === "orders" &&
            (loaded ? (
              <LiveOrders
                orders={data.orders}
                filter={filter}
                setFilter={setFilter}
                fresh={fresh}
                onComplete={completeOrder}
                onCancel={cancelOrder}
                onSetAmount={setAmount}
                onPrint={setReceiptOrder}
              />
            ) : (
              <section className="panel">
                <div className="empty">{connError ? "Waiting for the server…" : "Loading orders…"}</div>
              </section>
            ))}

          {tab === "manual" && (
            <ManualOrder
              menu={menu}
              deals={deals}
              shopId={shopId}
              onCreated={() => {
                poll();
                loadMenu().catch(() => {});
                setAnalyticsKey((k) => k + 1);
                setTab("orders");
                setFilter("pending");
              }}
            />
          )}
          {tab === "menu" && <MenuTab menu={menu} shopId={shopId} onChanged={async () => { await loadMenu(); }} />}
          {tab === "deals" && (
            <DealsTab menu={menu} deals={deals} shopId={shopId} onChanged={async () => { await loadDeals(); }} />
          )}
          {tab === "khata" && (
            <KhataTab shopId={shopId} shopName={shopName} refreshKey={analyticsKey} onNotify={notify} />
          )}
          {tab === "analytics" && (
            <AnalyticsTab shopId={shopId} shopName={shopName} refreshKey={analyticsKey} onNotify={notify} />
          )}
          {tab === "settings" && (
            <SettingsTab
              shopId={shopId}
              setting={shopSetting}
              onSaved={(s) => setShopSetting(s)}
              onNotify={notify}
            />
          )}
          {tab === "whatsapp" && (
            <WhatsAppTab
              onConnectionChange={setConnectedPhone}
              onOrderSent={() => {
                poll();
                setTab("orders");
                setFilter("pending");
                notify("Test WhatsApp order received!");
              }}
            />
          )}
        </main>
      </div>

      <ReceiptModal
        order={receiptOrder}
        shopName={shopName}
        shopPhone={shopSetting?.phone || connectedPhone}
        shopAddress={shopSetting?.address || ""}
        receiptFooter={shopSetting?.receiptFooter || "Thank you for shopping with us!"}
        onClose={() => setReceiptOrder(null)}
        onNotify={notify}
      />

      {toast && (
        <div className="toast no-print" role="status" aria-live="polite">
          ✓ {toast}
        </div>
      )}
    </div>
  );
}
