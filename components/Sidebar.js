"use client";

import Link from "next/link";

const NAV_ITEMS = [
  {
    key: "orders",
    label: "Live Orders",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
        <rect x="9" y="3" width="6" height="4" rx="1" />
        <path d="M9 12h6" />
        <path d="M9 16h4" />
      </svg>
    ),
  },
  {
    key: "manual",
    label: "Manual Order",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8" />
        <path d="M8 12h8" />
      </svg>
    ),
  },
  {
    key: "menu",
    label: "Products & Prices",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 6h16" />
        <path d="M4 12h16" />
        <path d="M4 18h10" />
      </svg>
    ),
  },
  {
    key: "deals",
    label: "Deals",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
        <circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    key: "khata",
    label: "Khata / Udhaar",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    key: "analytics",
    label: "Analytics & Reports",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 20V10" />
        <path d="M12 20V4" />
        <path d="M6 20v-6" />
      </svg>
    ),
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      </svg>
    ),
  },
  {
    key: "settings",
    label: "Shop Settings",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

const SHOP_LINKS = [
  { id: "medical", label: "Medical", href: "/medical" },
  { id: "dairy", label: "Doodh Shop", href: "/doodh" },
  { id: "bakery", label: "Bakery", href: "/bakery" },
  { id: "general", label: "General", href: "/general" },
  { id: "fastfood", label: "Fast Food", href: "/fastfood" },
  { id: "all", label: "All Shops", href: "/" },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  pendingCount,
  menuCount,
  dealsCount,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  isOnline,
  shopName,
  shopId,
  loadingDemo,
  onResetDemo,
  connectedPhone,
}) {
  function handleNav(key) {
    onSelectTab(key);
    onCloseMobile();
  }

  function getMeta(key) {
    if (key === "orders" && pendingCount > 0) {
      return <span className="nav-badge alert-badge">{pendingCount}</span>;
    }
    if (key === "menu" && menuCount > 0) {
      return <span className="nav-badge">{menuCount}</span>;
    }
    if (key === "deals" && dealsCount > 0) {
      return <span className="nav-badge">{dealsCount}</span>;
    }
    return null;
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}
        aria-label="Dashboard navigation"
      >
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <span className="brand-mark" aria-hidden="true">POS</span>
            {!collapsed && (
              <div className="brand-text">
                <h1>{shopName || "Smart POS"}</h1>
                <p>{connectedPhone || "WhatsApp not linked"}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            className="sidebar-icon-btn desktop-only"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {collapsed ? (
                <path d="m9 18 6-6-6-6" />
              ) : (
                <path d="m15 18-6-6 6-6" />
              )}
            </svg>
          </button>

          <button
            type="button"
            className="sidebar-icon-btn mobile-only"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav" role="tablist" aria-orientation="vertical">
          {!collapsed && <div className="sidebar-section-label">Dashboard</div>}
          {NAV_ITEMS.map(({ key, label, icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`sidebar-link ${active ? "active" : ""}`}
                onClick={() => handleNav(key)}
                title={collapsed ? label : undefined}
              >
                <span className="nav-icon">{icon}</span>
                {!collapsed && <span className="nav-label">{label}</span>}
                {!collapsed && getMeta(key)}
                {collapsed && key === "orders" && pendingCount > 0 && (
                  <span className="nav-dot" aria-label={`${pendingCount} pending`} />
                )}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="sidebar-demo">
            <div className="sidebar-section-label">Shop Dashboards</div>
            <div className="demo-grid">
              {SHOP_LINKS.map((s) => (
                <Link
                  key={s.id}
                  href={s.href}
                  onClick={onCloseMobile}
                  className={`demo-pill ${shopId === s.id ? "active" : ""}`}
                  style={{ textDecoration: "none" }}
                >
                  {s.label}
                </Link>
              ))}
            </div>
            <button
              type="button"
              disabled={loadingDemo}
              onClick={onResetDemo}
              className="btn small"
              style={{ width: "100%", marginTop: 8, fontSize: 12 }}
            >
              {loadingDemo ? "Seeding…" : "↻ Seed All Demo Shops"}
            </button>
          </div>
        )}

        <div className="sidebar-footer">
          <div className={`status-pill ${isOnline ? "online" : "offline-pill"}`}>
            <span className="status-dot" />
            {!collapsed && <span>{isOnline ? "Live Sync Active" : "Reconnecting…"}</span>}
          </div>
        </div>
      </aside>
    </>
  );
}
