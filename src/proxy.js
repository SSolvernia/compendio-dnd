// Proxy (formerly Middleware): host policy, CSRF and cache headers. It never
// reads the session, so public compendium pages stay static; real
// authorization lives in the pages, server actions and route handlers.
import { NextResponse } from "next/server";
import { env } from "cloudflare:workers";
import { checkHostPolicy, isReadMethod, isSameOrigin } from "@/lib/server/hosts";

// Per-user or private responses: never stored by shared caches or the service worker.
const PRIVATE_PATHS = [/^\/api\//, /^\/cuenta(\/|$)/, /^\/admin(\/|$)/, /^\/entrar$/, /^\/registro$/, /^\/combate(\/|$)/, /^\/turno(\/|$)/, /^\/personaje\/./];

export function proxy(request) {
  const { pathname, hostname } = request.nextUrl;

  // Production host only; version URLs share the production D1 and are read-only
  const blocked = checkHostPolicy({ hostname, method: request.method, pathname }, env);
  if (blocked) {
    return NextResponse.json({ error: blocked.error }, { status: blocked.status, headers: { "Cache-Control": "no-store" } });
  }

  // State-changing requests (server actions, API routes, Better Auth) must come from this origin
  if (!isReadMethod(request.method) && !isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  const response = NextResponse.next();
  if (PRIVATE_PATHS.some((re) => re.test(pathname))) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
