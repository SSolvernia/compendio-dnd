import { SheetError, deleteSheet, getSheet, saveSheet } from "@/lib/server/data/sheets";
import { fail, json, readJson, requireApiUser, serverError } from "@/lib/server/http";

const STATUS = { not_found: 404, conflict: 409, too_large: 413 };

export async function GET(request, { params }) {
  const { user, db, error } = await requireApiUser(request);
  if (error) return error;
  const { id } = await params;
  const sheet = await getSheet(db, user.id, id);
  return sheet ? json(sheet) : fail("Ficha no encontrada", 404, "not_found");
}

// PUT { character, baseUpdatedAt } — conditional on the version the client loaded.
export async function PUT(request, { params }) {
  const { user, db, error } = await requireApiUser(request);
  if (error) return error;
  const { id } = await params;
  const body = await readJson(request);
  if (!body || typeof body.character !== "object" || body.character === null) return fail("Ficha no válida", 400);
  const baseUpdatedAt = typeof body.baseUpdatedAt === "string" ? body.baseUpdatedAt : null;
  try {
    return json(await saveSheet(db, user.id, { id, baseUpdatedAt, character: body.character }));
  } catch (err) {
    if (err instanceof SheetError) return fail(err.message, STATUS[err.code] || 400, err.code);
    return serverError("update sheet", err);
  }
}

export async function DELETE(request, { params }) {
  const { user, db, error } = await requireApiUser(request);
  if (error) return error;
  const { id } = await params;
  return (await deleteSheet(db, user.id, id)) ? json({ ok: true }) : fail("Ficha no encontrada", 404, "not_found");
}
