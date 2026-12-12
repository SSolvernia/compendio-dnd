// Timestamps are ISO-8601 UTC text with milliseconds (see migrations/0001).
export function nowIso(date = new Date()) {
  return date.toISOString();
}
