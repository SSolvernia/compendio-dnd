// Password gate for the private /turno section (holds non-SRD data). Server-only.
// The cookie stores an HMAC derived from the password, so changing TURN_ACCESS_PASSWORD
// invalidates every open session. Closed (404) when the variable is not set.
import "server-only";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const TURN_COOKIE = "turno_acceso";
export const TURN_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const password = () => process.env.TURN_ACCESS_PASSWORD || "";

export function turnToken() {
  return createHmac("sha256", password()).update("compendio-turno-v1").digest("hex");
}

// Constant-time comparison of two strings (hashed first so lengths always match).
export function safeEqual(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

export function isTurnConfigured() {
  return password().length > 0;
}

export function checkPassword(candidate) {
  return isTurnConfigured() && safeEqual(candidate, password());
}

// "closed" (not configured) | "locked" | "open".
export async function getTurnAccess() {
  if (!isTurnConfigured()) return "closed";
  const store = await cookies();
  const value = store.get(TURN_COOKIE)?.value;
  return value && safeEqual(value, turnToken()) ? "open" : "locked";
}
