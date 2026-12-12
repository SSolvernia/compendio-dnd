-- =============================================================
-- 0002: data saved per account (character sheets and favorite spells)
--
-- A sheet stores the whole `character` object as JSON. Anything non-SRD a
-- player writes (homebrew) lives only here, in their own data, never in Git.
-- Every query is scoped by the session user on the server
-- (src/lib/server/data/*); there is no client access to D1.
-- =============================================================

CREATE TABLE character_sheets (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  -- 512 KB cap, same as MAX_SHEET_BYTES in src/lib/server/data/sheets.js
  data TEXT NOT NULL CHECK (json_valid(data) AND length(CAST(data AS BLOB)) <= 524288),
  schema_version INTEGER NOT NULL CHECK (typeof(schema_version) = 'integer' AND schema_version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_character_sheets_user_updated ON character_sheets(user_id, updated_at DESC);

-- The owner of a sheet never changes.
CREATE TRIGGER character_sheets_owner_immutable
BEFORE UPDATE OF user_id ON character_sheets
WHEN NEW.user_id IS NOT OLD.user_id
BEGIN SELECT RAISE(ABORT, 'owner_immutable'); END;

CREATE TABLE favorite_spells (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  spell_id TEXT NOT NULL
    CHECK (length(spell_id) BETWEEN 1 AND 100 AND spell_id NOT GLOB '*[^a-z0-9-]*'),
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, spell_id)
);
