import { NextResponse } from "next/server";
import { getSession, publicUser } from "@/lib/server/auth";
import { getDB } from "@/lib/server/env";
import { listFavorites } from "@/lib/server/data/favorites";

// Who is signed in, plus their favorite spells (client stores in src/lib/auth).
export async function GET(request) {
  const session = await getSession(request.headers);
  const headers = { "Cache-Control": "private, no-store" };
  if (!session) return NextResponse.json({ user: null, favorites: [] }, { headers });
  const favorites = await listFavorites(getDB(), session.user.id);
  return NextResponse.json({ user: publicUser(session.user), favorites }, { headers });
}
