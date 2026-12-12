import { SheetError, listSheets, saveSheet } from "@/lib/server/data/sheets";
import { fail, json, readJson, requireApiUser, serverError } from "@/lib/server/http";

const STATUS = { not_found: 404, conflict: 409, too_large: 413 };

export async function GET(request) {
  const { user, db, error } = await requireApiUser(request);
  if (error) return error;
  return json({ sheets: await listSheets(db, user.id) });
}

// POST { character } creates a sheet owned by the session user.
export async function POST(request) {
  const { user, db, error } = await requireApiUser(request);
  if (error) return error;
  const body = await readJson(request);
  if (!body || typeof body.character !== "object" || body.character === null) return fail("Ficha no válida", 400);
  try {
    return json(await saveSheet(db, user.id, { character: body.character }), 201);
  } catch (err) {
    if (err instanceof SheetError) return fail(err.message, STATUS[err.code] || 400, err.code);
    return serverError("create sheet", err);
  }
}
