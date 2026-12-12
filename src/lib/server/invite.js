// Invite code helpers shared by the admin panel and the registration action.

// No 0/O/1/I to avoid typos when the code is dictated or copied by hand
// (same alphabet as the CHECK in migrations/0001).
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 10; // 32^10 ≈ 2^50 combinations

export function generateInviteCode() {
  // 32 divides 256, so `byte % 32` is unbiased.
  const bytes = crypto.getRandomValues(new Uint8Array(INVITE_CODE_LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function normalizeInviteCode(raw) {
  return String(raw ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 32);
}
