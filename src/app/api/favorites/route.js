import { NextResponse } from "next/server";
import { getSession } from "@/lib/server/auth";
import { getDB } from "@/lib/server/env";
import { setFavorite } from "@/lib/server/data/favorites";

const headers = { "Cache-Control": "private, no-store" };

// POST { spellId, favorite: boolean } — the user always comes from the session.
export async function POST(request) {
  const session = await getSession(request.headers);
  if (!session) return NextResponse.json({ error: "No autenticado" }, { status: 401, headers });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.favorite !== "boolean") {
    return NextResponse.json({ error: "Petición no válida" }, { status: 400, headers });
  }
  const ok = await setFavorite(getDB(), session.user.id, body.spellId, body.favorite);
  if (!ok) return NextResponse.json({ error: "Conjuro desconocido" }, { status: 400, headers });
  return NextResponse.json({ ok: true }, { headers });
}
