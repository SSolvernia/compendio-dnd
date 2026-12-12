import "server-only";
import { generateInviteCode, normalizeInviteCode } from "../invite";
import { nowIso } from "../time";

const EXPIRY_DAYS = new Set([1, 7, 30]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function listInvites(db) {
  const { results } = await db
    .prepare(
      `SELECT ic.code, ic.note, ic.used_at, ic.expires_at, ic.created_at, u.display_username AS used_by_name
       FROM invite_codes ic LEFT JOIN users u ON u.id = ic.used_by
       ORDER BY ic.created_at DESC, ic.code LIMIT 100`
    )
    .all();
  return results;
}

export async function createInvite(db, adminId, { note, days }) {
  const now = new Date();
  const cleanNote = String(note ?? "").trim().slice(0, 80) || null;
  const d = Number(days);
  const expiresAt = EXPIRY_DAYS.has(d) ? nowIso(new Date(now.getTime() + d * 86_400_000)) : null;
  // A collision on 2^50 codes is practically impossible; retry once anyway.
  for (let attempt = 0; attempt < 2; attempt++) {
    const code = generateInviteCode();
    const { meta } = await db
      .prepare(
        `INSERT INTO invite_codes (code, note, created_by, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?) ON CONFLICT (code) DO NOTHING`
      )
      .bind(code, cleanNote, adminId, expiresAt, nowIso(now))
      .run();
    if (meta.changes === 1) return code;
  }
  throw new Error("could not generate a unique invite code");
}

/** Only unused codes can be revoked (used ones stay as an audit trail). */
export async function revokeInvite(db, code) {
  const row = await db
    .prepare("DELETE FROM invite_codes WHERE code = ? AND used_at IS NULL RETURNING code")
    .bind(normalizeInviteCode(code))
    .first();
  return Boolean(row);
}

export async function listMembers(db) {
  const { results } = await db
    .prepare(
      `SELECT u.id, u.display_username, u.name, u.is_admin, u.created_at,
              (SELECT COUNT(*) FROM character_sheets s WHERE s.user_id = u.id) AS sheets,
              (SELECT MAX(updatedAt) FROM auth_session a WHERE a.userId = u.id) AS last_seen
       FROM users u ORDER BY u.created_at, u.id`
    )
    .all();
  return results.map((r) => ({ ...r, is_admin: r.is_admin === 1 }));
}

/**
 * Deletes a member and, by cascade, their sessions, credentials, sheets and
 * favorites. Admins (including yourself) can't be deleted from the UI; the
 * guard is in the statement itself.
 */
export async function deleteMember(db, adminId, userId) {
  if (!UUID_RE.test(String(userId)) || userId === adminId) return false;
  // RETURNING instead of meta.changes: D1 also counts the cascaded rows.
  const row = await db.prepare("DELETE FROM users WHERE id = ? AND is_admin = 0 RETURNING id").bind(userId).first();
  return Boolean(row);
}
