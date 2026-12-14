// Helpers that turn menu items / deals / free text into priced order lines.
// Supports English, Roman Urdu, and Urdu script (اردو).
// A "line" is { kind: "item" | "deal", id, name, price, shop, quantity }.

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

// Convert Urdu/Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII 0-9
const DIGIT_MAP = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

const WORD_NUMBERS = [
  [/\b(?:aik|ek|ik|one)\b|(?<![\p{L}\p{N}])ایک(?![\p{L}\p{N}])/giu, "1"],
  [/\b(?:do|doo|two)\b|(?<![\p{L}\p{N}])دو(?![\p{L}\p{N}])/giu, "2"],
  [/\b(?:teen|tin|three)\b|(?<![\p{L}\p{N}])تین(?![\p{L}\p{N}])/giu, "3"],
  [/\b(?:chaar|char|four)\b|(?<![\p{L}\p{N}])چار(?![\p{L}\p{N}])/giu, "4"],
  [/\b(?:paanch|panch|five)\b|(?<![\p{L}\p{N}])پانچ(?![\p{L}\p{N}])/giu, "5"],
  [/\b(?:chhe|che|chay|six)\b|(?<![\p{L}\p{N}])چھ(?![\p{L}\p{N}])/giu, "6"],
  [/\b(?:saat|sat|seven)\b|(?<![\p{L}\p{N}])سات(?![\p{L}\p{N}])/giu, "7"],
  [/\b(?:aath|ath|eight)\b|(?<![\p{L}\p{N}])آٹھ(?![\p{L}\p{N}])/giu, "8"],
  [/\b(?:nau|noo|nine)\b|(?<![\p{L}\p{N}])نو(?![\p{L}\p{N}])/giu, "9"],
  [/\b(?:das|ten)\b|(?<![\p{L}\p{N}])دس(?![\p{L}\p{N}])/giu, "10"],
];

// lowercase, convert Urdu/Arabic digits, strip punctuation, collapse spaces
export const normalize = (s) =>
  String(s ?? "")
    .replace(/[۰-۹٠-٩]/g, (d) => DIGIT_MAP[d] ?? d)
    .toLowerCase()
    .replace(/[.,;:!?()[\]{}"'`|/\\+&\-_*#@~،۔؟]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function normalizeWithWordNumbers(s) {
  let out = " " + normalize(s) + " ";
  for (const [re, digit] of WORD_NUMBERS) {
    out = out.replace(re, digit);
  }
  return out.replace(/\s+/g, " ");
}

const FILLER = new Set(
  (
    "a an the and aur or plus with please pls plz order want need chahiye chahiyay chaheye chahie " +
    "bhai bhaiya bhaijan janab sir yaar hi hello hey salam slam assalamualaikum aslamoalikum aoa " +
    "i me my we mujhe mujh humein humen mera meri to for of from deliver delivery send bhej bhejo " +
    "bhejdo bhejwa bhejwado bhejdena dein de dena dijiye kar do kardo karwa thanks thank you shukriya " +
    "jaldi foran pcs pc piece pieces x also get give like would can could wanted ka ki ke ko se pe par " +
    "is are in at on it this that liter litre ltr kg kilo kgs gram g pao pack packs packet strip strips " +
    "patta pata box dabba dibba bottle botal dozen darjan adad " +
    "مجھے ہمیں اور کا کی کے کو سے پر بھیج بھیجیں بھیجدیں بھجوا دیں دو دینا چاہیے چاہیئے چاہئے " +
    "بھائی جان جلدی شکریہ سلام السلام علیکم آرڈر ارڈر کلو لیٹر پاو درجن پیکٹ پتہ ڈبہ بوتل عدد پیس پلیز"
  ).split(" ")
);

// Common Roman Urdu, Urdu script, and phonetic aliases -> item name keywords
const ITEM_ALIASES = [
  // Dairy / Doodh Shop
  { alias: "bhains ka doodh", match: "buffalo milk" },
  { alias: "بھینس کا دودھ", match: "buffalo milk" },
  { alias: "gae ka doodh", match: "cow milk" },
  { alias: "gaye ka doodh", match: "cow milk" },
  { alias: "گائے کا دودھ", match: "cow milk" },
  { alias: "doodh", match: "buffalo milk" },
  { alias: "dudh", match: "buffalo milk" },
  { alias: "dood", match: "buffalo milk" },
  { alias: "dhodh", match: "buffalo milk" },
  { alias: "milk", match: "buffalo milk" },
  { alias: "دودھ", match: "buffalo milk" },
  { alias: "dahi", match: "dahi" },
  { alias: "dahee", match: "dahi" },
  { alias: "yogurt", match: "dahi" },
  { alias: "دہی", match: "dahi" },
  { alias: "desi ghee", match: "desi ghee" },
  { alias: "ghee", match: "desi ghee" },
  { alias: "دیسی گھی", match: "desi ghee" },
  { alias: "گھی", match: "desi ghee" },
  { alias: "makhan", match: "makhan" },
  { alias: "makkhan", match: "makhan" },
  { alias: "butter", match: "makhan" },
  { alias: "مکھن", match: "makhan" },
  { alias: "lassi", match: "lassi" },
  { alias: "lasi", match: "lassi" },
  { alias: "لسی", match: "lassi" },
  { alias: "khoya", match: "khoya" },
  { alias: "کھویا", match: "khoya" },
  { alias: "paneer", match: "paneer" },
  { alias: "panir", match: "paneer" },
  { alias: "پنیر", match: "paneer" },

  // Medical Store
  { alias: "panadol", match: "panadol" },
  { alias: "panadaol", match: "panadol" },
  { alias: "penadol", match: "panadol" },
  { alias: "penedol", match: "panadol" },
  { alias: "پیناڈول", match: "panadol" },
  { alias: "پینادول", match: "panadol" },
  { alias: "augmentin", match: "augmentin" },
  { alias: "ogmentin", match: "augmentin" },
  { alias: "اگمنٹن", match: "augmentin" },
  { alias: "brufen", match: "brufen" },
  { alias: "brofen", match: "brufen" },
  { alias: "بروفن", match: "brufen" },
  { alias: "disprin", match: "disprin" },
  { alias: "desprin", match: "disprin" },
  { alias: "ڈسپرین", match: "disprin" },
  { alias: "risek", match: "risek" },
  { alias: "rizek", match: "risek" },
  { alias: "رائزک", match: "risek" },
  { alias: "ors", match: "ors" },
  { alias: "او آر ایس", match: "ors" },
  { alias: "dettol", match: "dettol" },
  { alias: "detol", match: "dettol" },
  { alias: "ڈیٹول", match: "dettol" },
  { alias: "thermometer", match: "thermometer" },
  { alias: "تھرمامیٹر", match: "thermometer" },
  { alias: "mask", match: "face mask" },
  { alias: "ماسک", match: "face mask" },
  { alias: "vitamin c", match: "vitamin c" },
  { alias: "vitamin", match: "vitamin c" },
  { alias: "وٹامن", match: "vitamin c" },

  // General / Kiryana Store
  { alias: "atta", match: "chakki atta" },
  { alias: "aata", match: "chakki atta" },
  { alias: "ata", match: "chakki atta" },
  { alias: "آٹا", match: "chakki atta" },
  { alias: "cheeni", match: "sugar" },
  { alias: "chini", match: "sugar" },
  { alias: "sugar", match: "sugar" },
  { alias: "چینی", match: "sugar" },
  { alias: "cooking oil", match: "cooking oil" },
  { alias: "oil", match: "cooking oil" },
  { alias: "tel", match: "cooking oil" },
  { alias: "tail", match: "cooking oil" },
  { alias: "dalda", match: "cooking oil" },
  { alias: "تیل", match: "cooking oil" },
  { alias: "آئل", match: "cooking oil" },
  { alias: "chawal", match: "basmati rice" },
  { alias: "chaawal", match: "basmati rice" },
  { alias: "rice", match: "basmati rice" },
  { alias: "چاول", match: "basmati rice" },
  { alias: "chai", match: "tapal" },
  { alias: "chaye", match: "tapal" },
  { alias: "patti", match: "tapal" },
  { alias: "tapal", match: "tapal" },
  { alias: "چائے", match: "tapal" },
  { alias: "پتی", match: "tapal" },
  { alias: "surf", match: "surf excel" },
  { alias: "saraf", match: "surf excel" },
  { alias: "سرف", match: "surf excel" },
  { alias: "anday", match: "eggs" },
  { alias: "anda", match: "eggs" },
  { alias: "andy", match: "eggs" },
  { alias: "eggs", match: "eggs" },
  { alias: "انڈے", match: "eggs" },
  { alias: "انڈا", match: "eggs" },
  { alias: "double roti", match: "bread" },
  { alias: "dabal roti", match: "bread" },
  { alias: "bread", match: "bread" },
  { alias: "ڈبل روٹی", match: "bread" },
  { alias: "namak", match: "salt" },
  { alias: "نمک", match: "salt" },
  { alias: "sabun", match: "soap" },
  { alias: "saboon", match: "soap" },
  { alias: "soap", match: "soap" },
  { alias: "صابن", match: "soap" },

  // Bakery
  { alias: "chocolate cake", match: "chocolate fudge cake" },
  { alias: "fudge cake", match: "chocolate fudge cake" },
  { alias: "pineapple cake", match: "pineapple cream cake" },
  { alias: "cake", match: "chocolate fudge cake" },
  { alias: "کیک", match: "chocolate fudge cake" },
  { alias: "patties", match: "chicken patties" },
  { alias: "patty", match: "chicken patties" },
  { alias: "پیٹیز", match: "chicken patties" },
  { alias: "sandwich", match: "club sandwich" },
  { alias: "سینڈوچ", match: "club sandwich" },
  { alias: "rusk", match: "rusks" },
  { alias: "cake rusk", match: "rusks" },
  { alias: "رس", match: "rusks" },
  { alias: "biscuit", match: "biscuits" },
  { alias: "biskit", match: "biscuits" },
  { alias: "بسکٹ", match: "biscuits" },
  { alias: "brownie", match: "brownie" },
  { alias: "براؤنی", match: "brownie" },

  // Fast Food
  { alias: "zinger", match: "zinger burger" },
  { alias: "زنگر", match: "zinger burger" },
  { alias: "beef burger", match: "beef smash burger" },
  { alias: "burger", match: "zinger burger" },
  { alias: "bargar", match: "zinger burger" },
  { alias: "برگر", match: "zinger burger" },
  { alias: "pizza", match: "fajita" },
  { alias: "piza", match: "fajita" },
  { alias: "پیزا", match: "fajita" },
  { alias: "fries", match: "fries" },
  { alias: "فرائز", match: "fries" },
  { alias: "shawarma", match: "shawarma" },
  { alias: "shwarma", match: "shawarma" },
  { alias: "شوارما", match: "shawarma" },
  { alias: "wings", match: "wings" },
  { alias: "ونگز", match: "wings" },
  { alias: "cold drink", match: "cold drink" },
  { alias: "botal", match: "cold drink" },
  { alias: "botel", match: "cold drink" },
  { alias: "کولڈ ڈرنک", match: "cold drink" },
  { alias: "بوتل", match: "cold drink" },
  { alias: "margarita", match: "margarita" },
];

const NUM = /^\d+$/;

const UNIT_PATTERN =
  "(?:x|×|pcs?|pieces?|liters?|litres?|ltrs?|kgs?|kilos?|pao|packs?|packets?|strips?|patta|pata|boxes?|dabba|dibba|bottles?|botal|dozens?|darjan|adad|کلو|لیٹر|پاو|درجن|پیکٹ|پتہ|گولی|ڈبہ|بوتل|عدد|پیس)";

/**
 * Free-text WhatsApp message -> lines (English, Roman Urdu, Urdu script).
 * Understands "2 margherita", "do kilo doodh", "۲ کلو دودھ اور ۱ دہی", deals, etc.
 */
export function parseMessage(message, menuItems, deals) {
  const text = normalizeWithWordNumbers(message);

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
        candidates.push({ kind: "item", doc: m, key: normalize(alias) });
      }
    }
  }
  candidates.sort((a, b) => b.key.length - a.key.length); // longest names first

  let rest = text;
  const lines = [];

  for (const c of candidates) {
    if (lines.some((l) => l.kind === c.kind && l.id === String(c.doc._id))) continue;
    const key = escapeRe(c.key).replace(/ /g, "\\s+");
    const re = new RegExp(
      `(?<![\\p{L}\\p{N}])(?:(\\d{1,3})\\s*(?:${UNIT_PATTERN})?\\s*)?${key}(?:e?s)?(?:\\s*(?:x|×|${UNIT_PATTERN})?\\s*(\\d{1,3}))?(?![\\p{L}\\p{N}])`,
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
      const existing = lines.find((l) => l.kind === c.kind && l.id === String(c.doc._id));
      if (existing) {
        existing.quantity = Math.min(existing.quantity + quantity, 99);
      } else {
        lines.push(
          c.kind === "deal" ? lineFromDeal(c.doc, quantity) : lineFromItem(c.doc, quantity)
        );
      }
    }
  }

  const unmatched = rest
    .split(" ")
    .filter((w) => w.length > 1 && !NUM.test(w) && !FILLER.has(w));

  return { lines, unmatched };
}

/**
 * Structured webhook payload -> lines.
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
