// Helpers that turn menu items / deals / free text into priced order lines.
// A "line" is { kind: "item" | "deal", id, name, price, quantity }.

export const lineFromItem = (doc, quantity) => ({
  kind: "item",
  id: String(doc._id),
  name: doc.name,
  price: doc.price,
  shop: doc.shop || "general",
  quantity,
});

export const lineFromDeal = (doc, quantity) => ({
  kind: "deal",
  id: String(doc._id),
  name: doc.title,
  price: doc.dealPrice,
  shop: doc.shop || "general",
  quantity,
});

export const totalOf = (lines) =>
  Math.round(lines.reduce((sum, l) => sum + l.price * l.quantity, 0) * 100) / 100;

export const summarize = (lines) =>
  lines.map((l) => `${l.quantity}× ${l.name}`).join(", ");

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// lowercase, strip punctuation, collapse spaces (keeps any script, e.g. Urdu)
export const normalize = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[.,;:!?()[\]{}"'`|/\\+&\-_*#@~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const FILLER = new Set(
  (
    "a an the and aur or plus with please pls plz order want need chahiye chahiyay bhai bhaiya " +
    "hi hello hey salam assalamualaikum aoa i me my we to for of from deliver delivery send bhejo " +
    "kar do dena dijiye thanks thank you shukriya jaldi pcs pc piece pieces x also get give like " +
    "would can could wanted ka ki ke ek teen one two three is are in at on it this that " +
    "liter litre ltr kg kilo kgs gram g pack packs strip strips box bottle dozen"
  ).split(" ")
);

// Common Roman Urdu / shorthand aliases -> item name keywords
const ITEM_ALIASES = [
  { alias: "doodh", match: "buffalo milk" },
  { alias: "dudh", match: "buffalo milk" },
  { alias: "milk", match: "buffalo milk" },
  { alias: "dahi", match: "dahi" },
  { alias: "yogurt", match: "dahi" },
  { alias: "ghee", match: "desi ghee" },
  { alias: "makhan", match: "makhan" },
  { alias: "butter", match: "makhan" },
  { alias: "lassi", match: "lassi" },
  { alias: "panadol", match: "panadol" },
  { alias: "panadaol", match: "panadol" },
  { alias: "augmentin", match: "augmentin" },
  { alias: "brufen", match: "brufen" },
  { alias: "disprin", match: "disprin" },
  { alias: "risek", match: "risek" },
  { alias: "dettol", match: "dettol" },
  { alias: "atta", match: "chakki atta" },
  { alias: "cheeni", match: "sugar" },
  { alias: "sugar", match: "sugar" },
  { alias: "anday", match: "eggs" },
  { alias: "eggs", match: "eggs" },
  { alias: "zinger", match: "zinger" },
];

const NUM = /^\d+$/;

/**
 * Free-text WhatsApp message -> lines.
 * Understands "2 margherita", "2x margherita", "margherita x2", plurals, and deal titles.
 * Anything left over is returned in `unmatched` so the owner can review it.
 */
export function parseMessage(message, menuItems, deals) {
  const text = " " + normalize(message) + " ";

  const stripMeta = (s) =>
    normalize(String(s ?? "").replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, " "));

  const candidates = [];
  for (const d of deals.filter((x) => x.isActive)) {
    const full = normalize(d.title);
    const base = stripMeta(d.title);
    if (full) candidates.push({ kind: "deal", doc: d, key: full });
    if (base && base !== full) candidates.push({ kind: "deal", doc: d, key: base });
  }
  for (const m of menuItems.filter((x) => x.isAvailable)) {
    const full = normalize(m.name);
    const base = stripMeta(m.name);
    if (full) candidates.push({ kind: "item", doc: m, key: full });
    if (base && base !== full) candidates.push({ kind: "item", doc: m, key: base });
    for (const { alias, match } of ITEM_ALIASES) {
      if (full.includes(match) && alias !== full && alias !== base) {
        candidates.push({ kind: "item", doc: m, key: alias });
      }
    }
  }
  candidates.sort((a, b) => b.key.length - a.key.length); // longest names first

  let rest = text;
  const lines = [];

  for (const c of candidates) {
    const key = escapeRe(c.key).replace(/ /g, "\\s+");
    const re = new RegExp(
      `(?<![\\p{L}\\p{N}])(?:(\\d{1,3})\\s*(?:x|×|pcs?|pieces?|liters?|litres?|ltrs?|kgs?|kilos?|packs?|strips?|boxes?|bottles?|dozens?)?\\s*)?${key}(?:e?s)?(?:\\s*(?:x|×)\\s*(\\d{1,3}))?(?![\\p{L}\\p{N}])`,
      "giu"
    );
    let qty = 0;
    let hit = false;
    rest = rest.replace(re, (_m, q1, q2) => {
      hit = true;
      qty += parseInt(q1 || q2 || "1", 10);
      return " ";
    });
    if (hit) {
      const quantity = Math.min(qty, 99);
      lines.push(
        c.kind === "deal" ? lineFromDeal(c.doc, quantity) : lineFromItem(c.doc, quantity)
      );
    }
  }

  const unmatched = rest
    .split(" ")
    .filter((w) => w.length > 1 && !NUM.test(w) && !FILLER.has(w));

  return { lines, unmatched };
}

/**
 * Structured webhook payload -> lines.
 * Accepts items: [{ menuItemId | id | name, quantity }],
 *         deals: [{ dealId | id | title | name, quantity }]  or  deal: "Family Deal" | {…}
 */
export function resolveStructured(payload, menuItems, deals) {
  const lines = [];
  const unresolved = [];
  const qtyOf = (v) => {
    const n = Math.floor(Number(v ?? 1));
    return Number.isFinite(n) && n > 0 ? Math.min(n, 99) : 1;
  };

  const items = Array.isArray(payload.items) ? payload.items : [];
  for (const it of items) {
    const ref = typeof it === "string" ? { name: it } : it || {};
    const id = ref.menuItemId || ref.id;
    const name = normalize(ref.name);
    const doc = menuItems.find(
      (m) => (id && String(m._id) === String(id)) || (name && normalize(m.name) === name)
    );
    if (doc && doc.isAvailable) lines.push(lineFromItem(doc, qtyOf(ref.quantity)));
    else unresolved.push(ref.name || String(id || "item"));
  }

  let dealRefs = Array.isArray(payload.deals) ? payload.deals : [];
  if (payload.deal) dealRefs = [...dealRefs, payload.deal];
  if (payload.dealId) dealRefs = [...dealRefs, { id: payload.dealId, quantity: payload.quantity }];
  for (const d of dealRefs) {
    const ref = typeof d === "string" ? { title: d } : d || {};
    const id = ref.dealId || ref.id;
    const title = normalize(ref.title || ref.name);
    const doc = deals.find(
      (x) => (id && String(x._id) === String(id)) || (title && normalize(x.title) === title)
    );
    if (doc && doc.isActive) lines.push(lineFromDeal(doc, qtyOf(ref.quantity)));
    else unresolved.push(ref.title || ref.name || String(id || "deal"));
  }

  return { lines, unresolved };
}
