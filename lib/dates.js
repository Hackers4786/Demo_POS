// "YYYY-MM-DD" for the shop's local day (en-CA formats dates as ISO).
export function dateKey(d = new Date(), tz = process.env.SHOP_TIMEZONE || "Asia/Karachi") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}
