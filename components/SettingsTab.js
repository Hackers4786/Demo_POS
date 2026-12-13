"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function SettingsTab({ shopId, setting, onSaved, onNotify }) {
  const [shopName, setShopName] = useState(setting?.shopName || "");
  const [phone, setPhone] = useState(setting?.phone || "");
  const [address, setAddress] = useState(setting?.address || "");
  const [receiptFooter, setReceiptFooter] = useState(
    setting?.receiptFooter || "Thank you for shopping with us!"
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setShopName(setting?.shopName || "");
    setPhone(setting?.phone || "");
    setAddress(setting?.address || "");
    setReceiptFooter(setting?.receiptFooter || "Thank you for shopping with us!");
  }, [setting]);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api("/api/settings", {
        method: "PATCH",
        body: { shop: shopId, shopName, phone, address, receiptFooter },
      });
      onSaved?.(res.setting);
      onNotify?.("Shop settings saved! Updated across dashboard & PDF bills.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Shop Settings (White-Label Branding)</h2>
      <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
        Yahan apni dukan ka naam, phone, address aur bill footer customize karein — ye foran Sidebar, Printed Receipt, aur WhatsApp PDF Bill par update ho jaye ga.
      </p>

      <form onSubmit={save} style={{ maxWidth: 560 }}>
        <div className="field">
          <label htmlFor="st-name">Shop / Business Name</label>
          <input
            id="st-name"
            type="text"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="e.g. Al-Shifa Medical Store"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="st-phone">Shop Phone / WhatsApp Number (for Bills)</label>
          <input
            id="st-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 0300-1234567"
          />
        </div>

        <div className="field">
          <label htmlFor="st-addr">Shop Address</label>
          <input
            id="st-addr"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. Main Bazar, Near City Hospital, Lahore"
          />
        </div>

        <div className="field">
          <label htmlFor="st-footer">Receipt / PDF Bill Footer Note</label>
          <input
            id="st-footer"
            type="text"
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            placeholder="e.g. Shukriya! Goods once sold can be exchanged within 3 days."
          />
        </div>

        {error && <div className="error">{error}</div>}

        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? "Saving…" : "Save Shop Settings"}
        </button>
      </form>
    </section>
  );
}
