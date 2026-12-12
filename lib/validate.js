import mongoose from "mongoose";

export const isId = (id) => mongoose.isValidObjectId(id);

// Returns a non-negative number (2 decimals) or null if invalid.
export function toMoney(v) {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

// Returns an integer 1..99, or 0 if invalid.
export function toQty(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 99) : 0;
}

export const clean = (v, max = 500) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
