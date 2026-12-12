// Host policy shared by the proxy and Better Auth. No bindings are imported
// here: callers pass the Worker env, so this stays unit-testable.
//
// - production host (PRODUCTION_HOST): full access.
// - native Worker version/preview URLs (*-<worker>.<subdomain>.workers.dev):
//   they share the production D1, so they are read-only. Sign-in and sign-out
//   stay allowed so authenticated read-only smoke tests are possible.
// - localhost: local development (isolated local D1), only when
//   ALLOW_LOCALHOST = "true" (never in production builds).
// - anything else: 404.

export const PREVIEW_WRITE_ALLOWLIST = new Set(["/api/auth/sign-in/username", "/api/auth/sign-out"]);

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function classifyHost(hostname, env = {}) {
  const host = String(hostname || "").toLowerCase();
  if (!host) return "unknown";
  if (env.PRODUCTION_HOST && host === env.PRODUCTION_HOST.toLowerCase()) return "production";
  if (env.PREVIEW_HOST_SUFFIX && host.endsWith(env.PREVIEW_HOST_SUFFIX.toLowerCase())) {
    const prefix = host.slice(0, -env.PREVIEW_HOST_SUFFIX.length);
    if (/^[a-z0-9-]{1,63}$/.test(prefix)) return "preview";
  }
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") {
    return env.ALLOW_LOCALHOST === "true" ? "local" : "unknown";
  }
  return "unknown";
}

/** Returns null when allowed, or { status, error } when the request must be rejected. */
export function checkHostPolicy({ hostname, method, pathname }, env = {}) {
  const kind = classifyHost(hostname, env);
  if (kind === "unknown") return { status: 404, error: "Not found" };
  if (kind === "preview" && !READ_METHODS.has(method) && !PREVIEW_WRITE_ALLOWLIST.has(pathname)) {
    return { status: 403, error: "Preview URLs are read-only" };
  }
  return null;
}

/** Origins allowed to send state-changing requests (CSRF check). */
export function trustedOrigins(env = {}) {
  const origins = [];
  if (env.BETTER_AUTH_URL) origins.push(new URL(env.BETTER_AUTH_URL).origin);
  if (env.PRODUCTION_HOST) origins.push(`https://${env.PRODUCTION_HOST}`);
  if (env.PREVIEW_HOST_SUFFIX) origins.push(`https://*${env.PREVIEW_HOST_SUFFIX}`);
  return [...new Set(origins)];
}

/**
 * Non-GET requests must come from the page's own origin. Covers server actions,
 * route handlers and Better Auth alike.
 */
export function isSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export function isReadMethod(method) {
  return READ_METHODS.has(method);
}
