export const SHOPS = {
  medical: {
    id: "medical",
    label: "Medical Store",
    shortLabel: "Medical",
    shopName: "Al-Shifa Medical",
    path: "/medical",
    keywords: [
      "panadol", "panadaol", "penadol", "augmentin", "brufen", "disprin", "risek", "ors",
      "dettol", "thermometer", "mask", "vitamin", "medicine", "dawai", "dawa", "goli", "goliya",
      "tablet", "tablets", "tab", "syrup", "capsule", "strip", "pharmacy", "medical",
      "fever", "bukhar", "sir dard", "pet dard", "flu", "first aid", "bandage", "injection", "paracetamol",
      "پیناڈول", "پینادول", "دوائی", "دوا", "گولی", "بخار", "بروفن", "ڈسپرین", "ڈیٹول", "ماسک", "میڈیکل",
    ],
  },
  dairy: {
    id: "dairy",
    label: "Doodh Shop",
    shortLabel: "Doodh Shop",
    shopName: "Madina Dairy & Milk",
    path: "/doodh",
    keywords: [
      "doodh", "dudh", "dood", "dhodh", "milk", "buffalo", "cow", "dahi", "dahee", "yogurt", "yoghurt",
      "ghee", "desi ghee", "makhan", "makkhan", "butter", "lassi", "lasi", "khoya", "paneer", "panir",
      "cream", "malai", "dairy", "nashta",
      "دودھ", "دہی", "گھی", "دیسی گھی", "مکھن", "لسی", "کھویا", "پنیر", "ملائی",
    ],
  },
  bakery: {
    id: "bakery",
    label: "Bakery",
    shortLabel: "Bakery",
    shopName: "Sweet Crust Bakery",
    path: "/bakery",
    keywords: [
      "cake", "fudge", "pineapple", "pastry", "pastries", "patties", "patty",
      "sandwich", "rusk", "biscuit", "biscuits", "biskit", "brownie", "bread", "bun",
      "cupcake", "bakery", "bakary", "birthday", "hi-tea", "mithai",
      "کیک", "پیٹیز", "سینڈوچ", "رس", "بسکٹ", "براؤنی", "مٹھائی", "بیکری",
    ],
  },
  general: {
    id: "general",
    label: "General Shop",
    shortLabel: "General",
    shopName: "Bismillah Super Mart",
    path: "/general",
    keywords: [
      "atta", "aata", "ata", "flour", "sugar", "cheeni", "chini", "oil", "tel", "tail", "dalda",
      "rice", "chawal", "chaawal", "basmati", "tea", "chai", "chaye", "patti", "tapal", "surf", "saraf", "excel",
      "soap", "sabun", "saboon", "safeguard", "eggs", "egg", "anday", "anda", "andy", "salt", "namak", "rashan",
      "grocery", "kiryana", "daal", "dal", "double roti", "dabal roti",
      "آٹا", "چینی", "تیل", "آئل", "چاول", "چائے", "پتی", "سرف", "انڈے", "انڈا", "نمک", "صابن", "ڈبل روٹی", "راشن",
    ],
  },
  fastfood: {
    id: "fastfood",
    label: "Fast Food",
    shortLabel: "Fast Food",
    shopName: "Taste Hub Fast Food",
    path: "/fastfood",
    keywords: [
      "zinger", "burger", "bargar", "pizza", "piza", "fajita", "margherita", "pepperoni",
      "fries", "shawarma", "shwarma", "wings", "margarita", "cold drink", "botal", "pepsi", "coke",
      "fastfood", "broast", "roll", "paratha",
      "زنگر", "برگر", "پیزا", "فرائز", "شوارما", "ونگز", "کولڈ ڈرنک", "بوتل", "رول", "پراٹھا",
    ],
  },
};

export const SHOP_LIST = Object.values(SHOPS);

// Maps URL aliases like /bakary -> bakery, /doodh -> dairy, /pharmacy -> medical
export function resolveShopSlug(slug) {
  if (!slug) return null;
  const s = String(slug).trim().toLowerCase();
  if (s === "all" || s === "home") return "all";
  if (SHOPS[s]) return s;
  const aliases = {
    bakary: "bakery",
    bake: "bakery",
    doodh: "dairy",
    dudh: "dairy",
    milk: "dairy",
    pharmacy: "medical",
    med: "medical",
    shop: "general",
    kiryana: "general",
    grocery: "general",
    food: "fastfood",
    pizza: "fastfood",
  };
  return aliases[s] || null;
}

export function getShopInfo(shopId) {
  if (!shopId || shopId === "all") {
    return { id: "all", label: "All Shops", shortLabel: "All Shops", shopName: "Smart POS (All Shops)", path: "/" };
  }
  return SHOPS[shopId] || SHOPS.general;
}

// Detect which shop an incoming WhatsApp order belongs to:
// 1. Check matched menu items / deals first (most accurate)
// 2. Fall back to keyword matching on the raw message text
export function detectShopForOrder(lines, rawMessage = "") {
  if (Array.isArray(lines) && lines.length > 0) {
    const counts = {};
    for (const l of lines) {
      const sh = l.shop;
      if (sh && SHOPS[sh]) {
        counts[sh] = (counts[sh] || 0) + (l.quantity || 1);
      }
    }
    const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (ranked.length > 0) return ranked[0][0];
  }

  const text = String(rawMessage || "").toLowerCase();
  let bestShop = null;
  let bestScore = 0;
  for (const shop of SHOP_LIST) {
    let score = 0;
    for (const kw of shop.keywords) {
      if (text.includes(kw)) score += kw.length;
    }
    if (score > bestScore) {
      bestScore = score;
      bestShop = shop.id;
    }
  }
  return bestShop || "general";
}
