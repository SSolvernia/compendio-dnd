import "server-only";
import { SCHEMA_VERSION, migrate } from "@/lib/character/schema";
import { nowIso } from "../time";

export const MAX_SHEET_BYTES = 512 * 1024; // must match the CHECK in migrations/0002
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class SheetError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

export function isSheetId(value) {
  return typeof value === "string" && UUID_RE.test(value);
}

// Same hardening as the old JSON import: unknown keys dropped, defaults filled.
function serialize(character) {
  const data = migrate(character);
  const json = JSON.stringify(data);
  if (new TextEncoder().encode(json).length > MAX_SHEET_BYTES) {
    throw new SheetError("La ficha es demasiado grande para guardarla.", "too_large");
  }
  const name = (data.identity?.name || "").trim().slice(0, 120) || "Sin nombre";
  return { json, name };
}

/** Sheets of one user, newest first (summary columns only). */
export async function listSheets(db, userId) {
  const { results } = await db
    .prepare(
      `SELECT id, name, updated_at,
              json_extract(data, '$.identity.classSlug') AS class_slug,
              json_extract(data, '$.identity.level') AS level
       FROM character_sheets WHERE user_id = ? ORDER BY updated_at DESC, id`
    )
    .bind(userId)
    .all();
  return results.map((r) => ({
    id: r.id,
    name: r.name,
    updatedAt: r.updated_at,
    classSlug: r.class_slug || "",
    level: Number(r.level) || 1,
  }));
}

/** One sheet, only if it belongs to the user. */
export async function getSheet(db, userId, id) {
  if (!isSheetId(id)) return null;
  const row = await db
    .prepare("SELECT id, data, updated_at FROM character_sheets WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .first();
  if (!row) return null;
  return { id: row.id, updatedAt: row.updated_at, character: migrate(JSON.parse(row.data)) };
}

/**
 * Creates (no id) or updates a sheet. Updates are conditional on the version
 * the client loaded (`baseUpdatedAt`), so a stale tab cannot silently
 * overwrite newer changes.
 */
export async function saveSheet(db, userId, { id = null, baseUpdatedAt = null, character }) {
  const { json, name } = serialize(character);
  const now = nowIso();

  if (id == null) {
    const newId = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO character_sheets (id, user_id, name, data, schema_version, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(newId, userId, name, json, SCHEMA_VERSION, now, now)
      .run();
    return { id: newId, updatedAt: now };
  }

  if (!isSheetId(id)) throw new SheetError("Ficha no encontrada.", "not_found");
  // Keep timestamps strictly increasing even if two saves land in the same millisecond.
  const result = await db
    .prepare(
      `UPDATE character_sheets
       SET name = ?1, data = ?2, schema_version = ?3,
           updated_at = CASE WHEN ?4 > updated_at THEN ?4
                             ELSE strftime('%Y-%m-%dT%H:%M:%fZ', updated_at, '+0.001 seconds') END
       WHERE id = ?5 AND user_id = ?6 AND (?7 IS NULL OR updated_at = ?7)
       RETURNING updated_at`
    )
    .bind(name, json, SCHEMA_VERSION, now, id, userId, baseUpdatedAt)
    .first();
  if (result) return { id, updatedAt: result.updated_at };

  const exists = await db
    .prepare("SELECT 1 FROM character_sheets WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .first();
  if (!exists) throw new SheetError("Ficha no encontrada.", "not_found");
  throw new SheetError(
    "La ficha cambió en otra pestaña o dispositivo. Recarga la página para ver la versión guardada.",
    "conflict"
  );
}

export async function deleteSheet(db, userId, id) {
  if (!isSheetId(id)) return false;
  const row = await db
    .prepare("DELETE FROM character_sheets WHERE id = ? AND user_id = ? RETURNING id")
    .bind(id, userId)
    .first();
  return Boolean(row);
}
