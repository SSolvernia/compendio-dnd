import "server-only";
import { hashPassword } from "better-auth/crypto";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, USERNAME_RE, syntheticEmail } from "../auth-options";
import { normalizeInviteCode } from "../invite";
import { nowIso } from "../time";

export class RegistrationError extends Error {}

/**
 * Creates an account by claiming an invite code. One D1 batch is one
 * transaction, and every statement only acts while the code is still
 * unclaimed and unexpired, so two concurrent registrations can never share a
 * code; a taken username aborts the whole batch.
 */
export async function registerWithInvite(db, input) {
  const code = normalizeInviteCode(input?.code);
  const displayUsername = String(input?.username ?? "").trim();
  const password = String(input?.password ?? "");
  const name = String(input?.name ?? "").trim().slice(0, 60) || displayUsername;

  if (!code) throw new RegistrationError("Introduce tu código de invitación.");
  if (!USERNAME_RE.test(displayUsername)) {
    throw new RegistrationError("El usuario debe tener de 3 a 30 caracteres: letras, números, «_» o «.».");
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new RegistrationError(
      `La contraseña debe tener entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`
    );
  }

  const username = displayUsername.toLowerCase();
  const now = nowIso();
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);

  let results;
  try {
    results = await db.batch([
      db
        .prepare(
          `INSERT INTO users (id, username, display_username, name, email, email_verified, is_admin, created_at, updated_at)
           SELECT ?1, ?2, ?3, ?4, ?5, 0, 0, ?6, ?6
           WHERE EXISTS (
             SELECT 1 FROM invite_codes
             WHERE code = ?7 AND used_at IS NULL AND (expires_at IS NULL OR expires_at > ?6)
           )`
        )
        .bind(userId, username, displayUsername, name, syntheticEmail(userId), now, code),
      db
        .prepare(
          `UPDATE invite_codes SET used_at = ?1, used_by = ?2
           WHERE code = ?3 AND used_at IS NULL AND (expires_at IS NULL OR expires_at > ?1)
             AND EXISTS (SELECT 1 FROM users WHERE id = ?2)`
        )
        .bind(now, userId, code),
      db
        .prepare(
          `INSERT INTO auth_account (id, accountId, providerId, userId, password, createdAt, updatedAt)
           SELECT ?1, ?2, 'credential', ?2, ?3, ?4, ?4
           WHERE EXISTS (SELECT 1 FROM invite_codes WHERE code = ?5 AND used_by = ?2)`
        )
        .bind(crypto.randomUUID(), userId, passwordHash, now, code),
    ]);
  } catch (err) {
    if (/UNIQUE constraint failed: users\.username/i.test(String(err?.message))) {
      throw new RegistrationError("Ese nombre de usuario ya existe.");
    }
    throw err;
  }

  const [userInsert, claim, accountInsert] = results.map((r) => r.meta.changes);
  if (userInsert !== 1 || claim !== 1 || accountInsert !== 1) {
    // Nothing was written if the code was invalid: every statement is guarded.
    throw new RegistrationError("Código de invitación no válido, caducado o ya usado.");
  }
  return { userId, username };
}
