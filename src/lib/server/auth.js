import "server-only";
import { betterAuth } from "better-auth";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getEnv } from "./env";
import { authModelOptions } from "./auth-options";
import { trustedOrigins } from "./hosts";

let cached;

export function getAuth() {
  if (cached) return cached;
  const env = getEnv();
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) {
    throw new Error("BETTER_AUTH_SECRET is missing or too short");
  }
  cached = betterAuth({
    ...authModelOptions(),
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    trustedOrigins: trustedOrigins(env),
  });
  return cached;
}

/** Validated session (D1 lookup) or null. */
export async function getSession(requestHeaders) {
  try {
    const result = await getAuth().api.getSession({ headers: requestHeaders });
    return result?.user?.id ? result : null;
  } catch (err) {
    console.error("getSession error:", err?.message || err);
    return null;
  }
}

/** Public view of the signed-in user (no e-mail, no internals). */
export function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayUsername: user.displayUsername || user.username,
    name: user.name,
    isAdmin: user.isAdmin === true || user.isAdmin === 1,
  };
}

/** Signed-in user for Server Components and Server Actions, or null. */
export async function getCurrentUser() {
  const session = await getSession(await headers());
  return session ? publicUser(session.user) : null;
}

// Only same-site relative paths (blocks open redirects like //evil.com).
export function safeNext(value, fallback = "/cuenta") {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : fallback;
}

/** For pages: redirects to the sign-in page when nobody is signed in. */
export async function requireUser(nextPath = "/cuenta") {
  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(safeNext(nextPath))}`);
  return user;
}

/**
 * For pages and actions: 404 unless the caller is an admin (doesn't reveal
 * /admin). The flag is read from D1 on every request (getSession), so revoking
 * it takes effect immediately.
 */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) notFound();
  return user;
}
