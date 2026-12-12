#!/usr/bin/env node
// Restores a backup written by scripts/d1/backup.mjs into an EMPTY database
// (fresh local state, or a new D1 that already has the migrations applied),
// then re-exports it and compares every row, value and storage type.
//
//   node scripts/d1/restore.mjs <backup.json> --target local --persist-to <fresh dir>
//   node scripts/d1/restore.mjs <backup.json> --target production --confirm-production <id>
//
// It refuses to write into a database that already holds application rows:
// a full restore is never replayed over live data.
import { readFileSync } from "node:fs";
import { D1_TABLES, dumpTable, openD1, parseArgs } from "./lib.mjs";

const args = parseArgs();
const file = args._[0];
if (!file) throw new Error("usage: restore.mjs <backup.json> --target local|production ...");
const backup = JSON.parse(readFileSync(file, "utf8"));

const d1 = await openD1(args);
try {
  for (const t of D1_TABLES) {
    const [{ n }] = await d1.query(`SELECT COUNT(*) AS n FROM "${t}"`);
    if (n !== 0) throw new Error(`target table ${t} is not empty (${n} rows): refusing to restore`);
  }

  const statements = [];
  for (const t of D1_TABLES) {
    const { columns, rows } = backup.tables[t];
    for (const { values } of rows) {
      statements.push({
        sql: `INSERT INTO "${t}" (${columns.map((c) => `"${c}"`).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
        params: columns.map((c) => values[c]),
      });
    }
  }
  // One batch is one transaction: the restore is all-or-nothing.
  if (statements.length) await d1.batch(statements);

  let differences = 0;
  for (const t of D1_TABLES) {
    const restored = await dumpTable(d1, t);
    const a = JSON.stringify(backup.tables[t]);
    const b = JSON.stringify(restored);
    if (a !== b) {
      differences++;
      console.error(`  ${t}: DIFFERENT (${backup.tables[t].rows.length} vs ${restored.rows.length} rows)`);
    } else {
      console.log(`  ${t}: ${restored.rows.length} rows identical`);
    }
  }
  if (differences) {
    console.error(`restore finished with ${differences} differing tables`);
    process.exitCode = 1;
  } else {
    console.log("restore verified: every row, value and storage type is identical");
  }
} finally {
  await d1.close();
}
