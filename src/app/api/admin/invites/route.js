import { createInvite, listInvites } from "@/lib/server/data/admin";
import { json, readJson, requireApiAdmin, serverError } from "@/lib/server/http";

export async function GET(request) {
  const { db, error } = await requireApiAdmin(request);
  if (error) return error;
  return json({ invites: await listInvites(db) });
}

// POST { note?, days?: 1 | 7 | 30 | 0 (never) }
export async function POST(request) {
  const { user, db, error } = await requireApiAdmin(request);
  if (error) return error;
  const body = (await readJson(request)) || {};
  try {
    return json({ code: await createInvite(db, user.id, { note: body.note, days: body.days }) }, 201);
  } catch (err) {
    return serverError("create invite", err);
  }
}
