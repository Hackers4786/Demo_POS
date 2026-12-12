"use client";

import { money } from "@/lib/format";

export default function Header({ sale, pendingCount, soundOn, onToggleSound, onTestSound, onOpenMenu, darkMode, onToggleDark }) {
  return (
    <header className="header no-print">
      <button
        type="button"
        className="menu-toggle mobile-only"
        onClick={onOpenMenu}
        aria-label="Open navigation menu"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <div className="stats">
        <div className="stat earn">
          <span className="label">Today’s Completed Earnings</span>
          <strong key={sale.totalEarned} className="bump">
            {money(sale.totalEarned)}
          </strong>
          <small>{sale.completedCount} completed order{sale.completedCount === 1 ? "" : "s"}</small>
        </div>
        <div className={`stat ${pendingCount ? "pending-on" : ""}`}>
          <span className="label">Pending Orders</span>
          <strong>{pendingCount}</strong>
          <small>waiting to be completed</small>
        </div>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="sound"
          onClick={onToggleDark}
          aria-pressed={darkMode}
          title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          {darkMode ? "☀️ Light" : "🌙 Dark"}
        </button>

        <button
          type="button"
          className="sound"
          onClick={onTestSound}
          title="Play order bell at full volume"
        >
          🔊 Test Bell
        </button>

        <button
          type="button"
          className={`sound ${soundOn ? "on" : ""}`}
          onClick={onToggleSound}
          aria-pressed={soundOn}
          title="Play a chime when a new WhatsApp order arrives"
        >
          {soundOn ? "🔔 Sound on" : "🔕 Muted"}
        </button>
      </div>
    </header>
  );
}
