import "server-only";
import { NextResponse } from "next/server";
import { getSession, publicUser } from "./auth";
import { getDB } from "./env";

const NO_STORE = { "Cache-Control": "private, no-store" };

export function json(data, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

export function fail(error, status, code) {
  return json({ error, ...(code ? { code } : {}) }, status);
}

export async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

/**
 * Session user for route handlers. The user id ALWAYS comes from the session,
 * never from the request body or URL.
 */
export async function requireApiUser(request) {
  const session = await getSession(request.headers);
  if (!session) return { error: fail("No autenticado", 401, "unauthenticated") };
  return { user: publicUser(session.user), db: getDB() };
}

/** Admin flag comes from D1 on every request, so revoking it is immediate. */
export async function requireApiAdmin(request) {
  const result = await requireApiUser(request);
  if (result.error) return result;
  if (!result.user.isAdmin) return { error: fail("No encontrado", 404, "not_found") };
  return result;
}

export function serverError(label, err) {
  console.error(`${label} failed:`, err?.message || err);
  return fail("Error interno", 500);
}
