// Bootstrap of an admin account (there is no public sign-up).
//
//   npm run admin:create -- --target local
//   npm run admin:create -- --target production --confirm-production <production D1 id>
//   (optional: --username Shiru --name "Shiru")
//
// Creates the user and its credential in one D1 batch with a random password.
// The password is never printed or passed on the command line: it is written
// to ~/.grimorio/admin-<username>.txt (directory 0700, file 0600). Sign in with
// it, change it in /cuenta → Seguridad, then delete the file.
import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { hashPassword } from "better-auth/crypto";

const { values } = parseArgs({
  options: {
    target: { type: "string" },
    "confirm-production": { type: "string" },
    username: { type: "string", default: "Shiru" },
    name: { type: "string" },
  },
});

const config = readFileSync(new URL("../cloudflare.config.ts", import.meta.url), "utf8");
const constant = (name) => config.match(new RegExp(`const ${name} = "([^"]+)"`))?.[1];
const LOCAL_D1_ID = constant("LOCAL_D1_ID");
const PRODUCTION_D1_ID = constant("PRODUCTION_D1_ID");

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};

let databaseId;
const cfArgs = [];
if (values.target === "local") {
  databaseId = LOCAL_D1_ID;
  cfArgs.push("--local");
  if (process.env.CF_PERSIST_TO) cfArgs.push("--persist-to", process.env.CF_PERSIST_TO);
} else if (values.target === "production") {
  if (!PRODUCTION_D1_ID || /^0{8}-/.test(PRODUCTION_D1_ID)) fail("PRODUCTION_D1_ID is not set in cloudflare.config.ts");
  if (values["confirm-production"] !== PRODUCTION_D1_ID) {
    fail(`Refusing to write to production without --confirm-production ${PRODUCTION_D1_ID}`);
  }
  databaseId = PRODUCTION_D1_ID;
} else {
  fail("Usage: npm run admin:create -- --target local|production [--confirm-production <id>] [--username Shiru]");
}

const displayUsername = values.username.trim();
if (!/^[a-zA-Z0-9_.]{3,30}$/.test(displayUsername)) fail("Invalid username (3-30: letters, digits, _ or .)");
const username = displayUsername.toLowerCase();
const name = (values.name || displayUsername).trim().slice(0, 60);

const userId = randomUUID();
const password = randomBytes(18).toString("base64url");
const passwordHash = await hashPassword(password);
const now = new Date().toISOString();

const body = {
  batch: [
    {
      sql: `INSERT INTO users (id, username, display_username, name, email, email_verified, is_admin, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 0, 1, ?, ?)`,
      params: [userId, username, displayUsername, name, `${userId}@users.invalid`, now, now],
    },
    {
      sql: `INSERT INTO auth_account (id, accountId, providerId, userId, password, createdAt, updatedAt)
            VALUES (?, ?, 'credential', ?, ?, ?, ?)`,
      params: [randomUUID(), userId, userId, passwordHash, now, now],
    },
  ],
};

const dir = join(homedir(), ".grimorio");
mkdirSync(dir, { recursive: true, mode: 0o700 });
chmodSync(dir, 0o700);

let result;
if (values.target === "local") {
  // `cf d1 query` has no local mode: apply the inserts as a one-off migration
  // tracked in its own bookkeeping table, from a private directory that is
  // deleted right after.
  const q = (v) => (typeof v === "number" ? String(v) : `'${String(v).replaceAll("'", "''")}'`);
  const sql = body.batch
    .map(({ sql, params }) => {
      let i = 0;
      return `${sql.replace(/\?/g, () => q(params[i++]))};`;
    })
    .join("\n");
  const seedDir = mkdtempSync(join(dir, "seed-"));
  writeFileSync(join(seedDir, `${Date.now()}_admin_${username}.sql`), `${sql}\n`, { mode: 0o600 });
  try {
    result = spawnSync(
      "npx",
      ["cf", "d1", "migrations", "apply", databaseId, ...cfArgs, "--dir", seedDir, "--table", "local_admin_seed"],
      { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" }
    );
  } finally {
    rmSync(seedDir, { recursive: true, force: true });
  }
} else {
  result = spawnSync("npx", ["cf", "d1", "query", databaseId, "--quiet", "--body", JSON.stringify(body)], {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
  });
}
if (result.status !== 0) {
  const message = `${result.stderr}\n${result.stdout}`;
  // Never echo the request body (it holds the hash); only say what failed.
  if (/UNIQUE constraint failed: users\.username/.test(message)) fail(`The username "${username}" already exists.`);
  fail(`creating the admin failed (exit ${result.status}). Did you apply the migrations?`);
}

const file = join(dir, `admin-${username}${values.target === "local" ? "-local" : ""}.txt`);
writeFileSync(file, `${displayUsername}\n${password}\n`, { mode: 0o600 });
chmodSync(file, 0o600);
console.log(`Admin "${displayUsername}" created on ${values.target}. Password saved to ${file} (0600).`);
console.log("Sign in at /entrar, change it in /cuenta → Seguridad, then delete that file.");
