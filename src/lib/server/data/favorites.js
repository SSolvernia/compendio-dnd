import "server-only";
import spells from "@/data/spells.json";
import { nowIso } from "../time";

const SPELL_IDS = new Set(spells.map((s) => s.id));

export function isSpellId(value) {
  return typeof value === "string" && SPELL_IDS.has(value);
}

export async function listFavorites(db, userId) {
  const { results } = await db
    .prepare("SELECT spell_id FROM favorite_spells WHERE user_id = ? ORDER BY created_at DESC, spell_id")
    .bind(userId)
    .all();
  return results.map((r) => r.spell_id);
}

/** Idempotent: adding twice or removing a missing favorite is a no-op. */
export async function setFavorite(db, userId, spellId, favorite) {
  if (!isSpellId(spellId)) return false;
  if (favorite) {
    await db
      .prepare("INSERT INTO favorite_spells (user_id, spell_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
      .bind(userId, spellId, nowIso())
      .run();
  } else {
    await db.prepare("DELETE FROM favorite_spells WHERE user_id = ? AND spell_id = ?").bind(userId, spellId).run();
  }
  return true;
}
