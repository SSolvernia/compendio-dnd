// Helpers for the D1 maintenance scripts (backup, restore).
//
// Rules:
// - Private data (backups) lives only under ~/.grimorio (0700 directories,
//   0600 files), never inside the repository or build inputs.
// - Row values are never printed or included in error text.
// - Production D1 is touched only with an explicit --confirm-production <id>.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const REPO_ROOT = resolve(import.meta.dirname, "../..");
export const PRIVATE_ROOT = join(homedir(), ".grimorio");

const config = readFileSync(join(REPO_ROOT, "cloudflare.config.ts"), "utf8");
const constant = (name) => config.match(new RegExp(`const ${name} = "([^"]+)"`))?.[1];
export const PRODUCTION_D1_ID = constant("PRODUCTION_D1_ID");
export const LOCAL_D1_ID = constant("LOCAL_D1_ID");
export const LOCAL_STATE = join(REPO_ROOT, ".cloudflare/state/v3");

// Application tables in FK-safe order. Better Auth sessions, verifications and
// rate limits are runtime state and are not backed up (restoring them would
// resurrect revoked sessions).
export const D1_TABLES = ["users", "auth_account", "invite_codes", "character_sheets", "favorite_spells"];
const PRIMARY_KEYS = { invite_codes: "code", favorite_spells: "user_id, spell_id" };

export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      out._.push(a);
      continue;
    }
    const [k, v] = a.slice(2).split("=", 2);
    if (v !== undefined) out[k] = v;
    else if (argv[i + 1] && !argv[i + 1].startsWith("--")) out[k] = argv[++i];
    else out[k] = true;
  }
  return out;
}

export function ensurePrivateDir(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  return dir;
}

export function writePrivateJson(file, data) {
  writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
  chmodSync(file, 0o600);
}

export async function openD1(args) {
  if (args.target === "local") {
    return openLocalD1(args["persist-to"] ? resolve(args["persist-to"], "v3") : LOCAL_STATE);
  }
  if (args.target === "production") {
    if (!PRODUCTION_D1_ID || /^0{8}-/.test(PRODUCTION_D1_ID)) throw new Error("PRODUCTION_D1_ID is not set");
    if (args["confirm-production"] !== PRODUCTION_D1_ID) {
      throw new Error(`production access requires --confirm-production ${PRODUCTION_D1_ID}`);
    }
    return openRemoteD1(PRODUCTION_D1_ID);
  }
  throw new Error("--target must be local or production");
}

async function openLocalD1(statePath) {
  const { Miniflare, convertV4MiniflareOptions } = await import(join(REPO_ROOT, "node_modules/miniflare/dist/src/index.js"));
  const opts = convertV4MiniflareOptions({
    modules: true,
    script: "export default { fetch() { return new Response(null, { status: 404 }) } }",
    compatibilityDate: "2026-12-01",
    d1Databases: { DB: LOCAL_D1_ID },
  });
  const mf = new Miniflare({ ...opts, resourcePersistencePath: statePath });
  const db = await mf.getD1Database("DB");
  return {
    kind: "local",
    async query(sql) {
      return (await db.prepare(sql).all()).results;
    },
    async batch(statements) {
      await db.batch(statements.map(({ sql, params = [] }) => db.prepare(sql).bind(...params)));
    },
    close: () => mf.dispose(),
  };
}

function cf(args) {
  const res = spawnSync("npx", ["cf", ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (res.status !== 0) throw new Error(`cf ${args.slice(0, 3).join(" ")} failed (exit ${res.status})`);
  return res.stdout;
}

function openRemoteD1(databaseId) {
  return {
    kind: "production",
    async query(sql) {
      const out = JSON.parse(cf(["d1", "query", databaseId, "--quiet", "--json", "--sql", sql]));
      const first = Array.isArray(out) ? out[0] : out;
      return first?.results ?? first?.result?.[0]?.results ?? [];
    },
    // One D1 batch = one transaction (all statements or none)
    async batch(statements) {
      cf(["d1", "query", databaseId, "--quiet", "--body", JSON.stringify({ batch: statements })]);
    },
    close: async () => {},
  };
}

export async function dumpTable(d1, table) {
  const cols = (await d1.query(`SELECT name FROM pragma_table_info('${table}') ORDER BY cid`)).map((c) => c.name);
  if (!cols.length) throw new Error(`table ${table} does not exist in the target`);
  const typed = cols.map((c) => `typeof("${c}") AS "__t_${c}"`).join(", ");
  const rows = await d1.query(`SELECT *, ${typed} FROM "${table}" ORDER BY ${PRIMARY_KEYS[table] || "id"}`);
  return {
    columns: cols,
    rows: rows.map((r) => {
      const values = {};
      const types = {};
      for (const c of cols) {
        values[c] = r[c];
        types[c] = r[`__t_${c}`];
      }
      return { values, types };
    }),
  };
}
