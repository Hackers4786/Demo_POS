import { NextResponse } from "next/server";

export const json = (data, status = 200) => NextResponse.json(data, { status });
export const fail = (message, status = 400) =>
  NextResponse.json({ error: message }, { status });

// Wraps a route handler so unexpected errors become clean JSON 500s.
export function handle(fn) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      console.error(err);
      return fail(err?.message || "Server error", 500);
    }
  };
}
