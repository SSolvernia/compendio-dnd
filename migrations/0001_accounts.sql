-- =============================================================
-- 0001: accounts (users, Better Auth tables, invite codes)
--
-- Conventions (see docs/cloudflare.md):
--   * ids are lowercase UUID text;
--   * timestamps are ISO-8601 UTC text with milliseconds
--     (YYYY-MM-DDTHH:MM:SS.sssZ), so text order equals time order;
--   * booleans are INTEGER 0/1.
-- Better Auth maps its "user" model onto `users` (src/lib/server/auth-options.js)
-- and keeps its own column names in the auth_* tables.
-- There is no public sign-up: a user row only exists if an invite code was
-- claimed (src/lib/server/data/accounts.js) or the admin bootstrap script ran.
-- =============================================================

CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36),
  -- Login name, normalized to lowercase by the app (Better Auth username plugin)
  username TEXT NOT NULL UNIQUE
    CHECK (length(username) BETWEEN 3 AND 30 AND username NOT GLOB '*[^a-z0-9_.]*'),
  -- The username as the person typed it ("Shiru")
  display_username TEXT NOT NULL CHECK (lower(display_username) = username),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  -- Better Auth requires an e-mail; it is synthetic (<id>@users.invalid) and never shown
  email TEXT NOT NULL UNIQUE CHECK (email = id || '@users.invalid'),
  email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
  image TEXT,
  is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE auth_session (
  id TEXT PRIMARY KEY NOT NULL,
  expiresAt TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  ipAddress TEXT,
  userAgent TEXT,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_auth_session_user ON auth_session(userId);
CREATE INDEX idx_auth_session_expires ON auth_session(expiresAt);

CREATE TABLE auth_account (
  id TEXT PRIMARY KEY NOT NULL,
  accountId TEXT NOT NULL,
  providerId TEXT NOT NULL,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  accessToken TEXT,
  refreshToken TEXT,
  idToken TEXT,
  accessTokenExpiresAt TEXT,
  refreshTokenExpiresAt TEXT,
  scope TEXT,
  password TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  -- Only username/password sign-in exists: one credential row per user, holding
  -- a Better Auth scrypt hash (<32 hex salt>:<128 hex key>).
  CHECK (providerId = 'credential'),
  CHECK (accountId = userId),
  CHECK (length(password) = 161 AND substr(password, 33, 1) = ':')
);

CREATE UNIQUE INDEX idx_auth_account_provider ON auth_account(providerId, accountId);
CREATE INDEX idx_auth_account_user ON auth_account(userId);

CREATE TABLE auth_verification (
  id TEXT PRIMARY KEY NOT NULL,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expiresAt TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE INDEX idx_auth_verification_identifier ON auth_verification(identifier);

CREATE TABLE auth_rate_limit (
  id TEXT PRIMARY KEY NOT NULL,
  key TEXT NOT NULL UNIQUE,
  count INTEGER NOT NULL,
  lastRequest INTEGER NOT NULL
);

-- Invite codes: 10 characters from an alphabet without 0/O/1/I.
CREATE TABLE invite_codes (
  code TEXT PRIMARY KEY NOT NULL
    CHECK (length(code) = 10 AND code NOT GLOB '*[^ABCDEFGHJKLMNPQRSTUVWXYZ23456789]*'),
  note TEXT CHECK (note IS NULL OR length(note) <= 80),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  used_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  used_at TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  CHECK (used_by IS NULL OR used_at IS NOT NULL)
);

CREATE INDEX idx_invite_codes_created ON invite_codes(created_at);

-- An invite code can be claimed only once (used_at never changes after that;
-- deleting the member only clears used_by).
CREATE TRIGGER invite_codes_single_use
BEFORE UPDATE OF used_at ON invite_codes
WHEN OLD.used_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'invite_code_already_used'); END;
