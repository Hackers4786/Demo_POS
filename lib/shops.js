export const SHOPS = {
  medical: {
    id: "medical",
    label: "Medical Store",
    shortLabel: "Medical",
    shopName: "Al-Shifa Medical",
    path: "/medical",
    keywords: [
      "panadol", "panadaol", "augmentin", "brufen", "disprin", "risek", "ors",
      "dettol", "thermometer", "mask", "vitamin", "medicine", "dawai", "dawa",
      "tablet", "tablets", "tab", "syrup", "capsule", "strip", "pharmacy", "medical",
      "fever", "flu", "first aid", "bandage", "injection", "paracetamol",
    ],
  },
  dairy: {
    id: "dairy",
    label: "Doodh Shop",
    shortLabel: "Doodh Shop",
    shopName: "Madina Dairy & Milk",
    path: "/doodh",
    keywords: [
      "doodh", "dudh", "milk", "buffalo", "cow", "dahi", "yogurt", "yoghurt",
      "ghee", "desi ghee", "makhan", "butter", "lassi", "khoya", "paneer",
      "cream", "malai", "dairy", "nashta",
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
      "sandwich", "rusk", "biscuit", "biscuits", "brownie", "bread", "bun",
      "cupcake", "bakery", "bakary", "birthday", "hi-tea",
    ],
  },
  general: {
    id: "general",
    label: "General Shop",
    shortLabel: "General",
    shopName: "Bismillah Super Mart",
    path: "/general",
    keywords: [
      "atta", "ata", "flour", "sugar", "cheeni", "chini", "oil", "dalda",
      "rice", "chawal", "basmati", "tea", "chai", "tapal", "surf", "excel",
      "soap", "safeguard", "eggs", "egg", "anday", "salt", "namak", "rashan",
      "grocery", "kiryana", "daal", "dal",
    ],
  },
  fastfood: {
    id: "fastfood",
    label: "Fast Food",
    shortLabel: "Fast Food",
    shopName: "Taste Hub Fast Food",
    path: "/fastfood",
    keywords: [
      "zinger", "burger", "pizza", "fajita", "margherita", "pepperoni",
      "fries", "shawarma", "wings", "margarita", "cold drink", "pepsi", "coke",
      "fastfood", "broast", "roll", "paratha",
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
