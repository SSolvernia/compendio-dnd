#!/usr/bin/env node
// Read-only backup of every application table in D1 (values plus the SQLite
// storage type of each value) to ~/.grimorio/backups/<timestamp>/d1-backup.json
// (directory 0700, file 0600). Only table names and row counts are printed.
//
//   node scripts/d1/backup.mjs --target local
//   node scripts/d1/backup.mjs --target production --confirm-production <production D1 id>
//
// Production uses the `cf` login (npx cf auth login). Restore with
// scripts/d1/restore.mjs into a fresh database (see docs/cloudflare.md).
import { join } from "node:path";
import { D1_TABLES, PRIVATE_ROOT, dumpTable, ensurePrivateDir, openD1, parseArgs, writePrivateJson } from "./lib.mjs";

const args = parseArgs();
const d1 = await openD1(args);
try {
  const tables = {};
  for (const t of D1_TABLES) tables[t] = await dumpTable(d1, t);
  const migrations = (await d1.query("SELECT name FROM d1_migrations ORDER BY id")).map((r) => r.name);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = ensurePrivateDir(join(ensurePrivateDir(join(PRIVATE_ROOT, "backups")), `${d1.kind}-${stamp}`));
  const file = join(dir, "d1-backup.json");
  writePrivateJson(file, { meta: { target: d1.kind, exported_at: new Date().toISOString(), migrations }, tables });
  console.log(`wrote ${file}`);
  for (const [t, v] of Object.entries(tables)) console.log(`  ${t}: ${v.rows.length}`);
} finally {
  await d1.close();
}
