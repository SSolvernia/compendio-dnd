// Refuses `npm run deploy` unless .cloudflare/output holds a production build.
// Every Vite mode (dev, local-preview, workers-test) writes to the same output
// directory, and `cf deploy --prebuilt` uploads whatever is there.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const config0 = readFileSync(new URL("../cloudflare.config.ts", import.meta.url), "utf8");
const constant = (name) => config0.match(new RegExp(`const ${name} = "([^"]+)"`))?.[1];
const PRODUCTION_D1_ID = constant("PRODUCTION_D1_ID");
const PRODUCTION_HOST = constant("PRODUCTION_HOST");
const CUTOVER = /const CUTOVER = true;/.test(config0);
const SECRETS = ["BETTER_AUTH_SECRET", "PHB_GITHUB_TOKEN"];

const rootUrl = new URL("../.cloudflare/output/v1/", import.meta.url);
const fail = (msg) => {
  console.error(`deploy blocked: ${msg}. Run \`npm run build:production\` first.`);
  process.exit(1);
};

let config, worker;
try {
  config = JSON.parse(readFileSync(new URL("config.json", rootUrl), "utf8"));
  worker = JSON.parse(readFileSync(new URL("workers/default/worker.config.json", rootUrl), "utf8"));
} catch {
  fail("no build output found");
}
const env = worker.env || {};
if (config.buildContext?.mode !== "production") fail(`build mode is "${config.buildContext?.mode}"`);
if (!PRODUCTION_D1_ID || /^0{8}-/.test(PRODUCTION_D1_ID)) fail("PRODUCTION_D1_ID is a placeholder");
if (env.DB?.id !== PRODUCTION_D1_ID) fail("DB binding is not the production database");
if (env.ALLOW_LOCALHOST?.value !== "false") fail('ALLOW_LOCALHOST is not "false"');
if (env.BETTER_AUTH_URL?.value !== `https://${PRODUCTION_HOST}`) fail("BETTER_AUTH_URL is not the production origin");
if (worker.workersDev !== false) fail("workers.dev is not disabled");
for (const name of SECRETS) {
  if (env[name]?.type !== "secret") fail(`${name} is not declared as a secret binding`);
}
const domains = worker.domains || [];
const expected = CUTOVER ? [PRODUCTION_HOST] : [];
if (JSON.stringify(domains) !== JSON.stringify(expected)) {
  fail(`domains ${JSON.stringify(domains)} do not match CUTOVER=${CUTOVER}`);
}

// The PHB 2024 data (copyrighted, private repo) must never be bundled. When the
// gitignored local copy exists, make sure none of its distinctive text made it
// into the output.
const phbRoot = new URL("../src/data/phb/", import.meta.url);
if (existsSync(phbRoot)) {
  // SRD text that PHB entries may legitimately share (e.g. a feat name or a rule).
  const srd = ["clases", "trasfondos", "dotes", "especies"]
    .map((f) => readFileSync(new URL(`../src/data/srd/${f}.json`, import.meta.url), "utf8"))
    .join("\n");
  // Every PHB record: subclasses (one file per class), backgrounds and origin feats.
  const files = [
    ...(existsSync(new URL("subclases/", phbRoot))
      ? readdirSync(new URL("subclases/", phbRoot)).map((f) => new URL(`subclases/${f}`, phbRoot))
      : []),
    ...readdirSync(phbRoot).filter((f) => f.endsWith(".json")).map((f) => new URL(f, phbRoot)),
  ];
  const needles = [];
  for (const file of files) {
    for (const record of JSON.parse(readFileSync(file, "utf8"))) {
      // 40 characters from the middle of the record's longest text value: string
      // contents survive bundling verbatim, unlike JSON keys and punctuation.
      const strings = [];
      const collect = (v) =>
        typeof v === "string" ? strings.push(v) : v && typeof v === "object" ? Object.values(v).forEach(collect) : null;
      collect(record);
      const longest = strings.sort((a, b) => b.length - a.length)[0] || "";
      const start = Math.floor(longest.length / 2) - 20;
      const sample = longest.slice(start, start + 40);
      if (sample.length === 40 && !srd.includes(sample)) needles.push(sample);
    }
  }
  const outDir = new URL("../.cloudflare/output/", import.meta.url).pathname;
  const walk = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const p = join(dir, name);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  for (const file of walk(outDir)) {
    const content = readFileSync(file, "utf8");
    const hit = needles.find((n) => content.includes(n));
    if (hit) fail(`PHB data found in ${file}`);
  }
  console.log(`deploy check: no PHB data in the output (${needles.length} samples)`);
}

console.log(`deploy check ok: production build, D1 ${PRODUCTION_D1_ID}, domains=${JSON.stringify(domains)}`);
