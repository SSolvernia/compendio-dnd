// Local workerd integration harness.
//
// Builds the Worker in the "workers-test" mode, applies the D1 migrations to a
// throwaway persistence directory, seeds an admin and an expired invite through
// SQL and serves the build with `vite preview` (workerd, real local D1
// binding, remote bindings disabled). Nothing here can reach production:
// non-production modes never carry the production D1 ID and remoteBindings is
// false in vite.config.ts.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";

export const ROOT = resolve(import.meta.dirname, "../..");
export const LOCAL_D1_ID = "00000000-0000-4000-8000-00000000d00d";
const MODE = "workers-test";
const DEV_VARS = join(ROOT, `.dev.vars.${MODE}`);

export const ADMIN = { username: "Shiru", password: "admin-password-123", id: randomUUID() };
export const EXPIRED_INVITE = "EXPJREDXXX"; // valid alphabet, already expired

function run(cmd, args, env = {}) {
  const res = spawnSync(cmd, args, { cwd: ROOT, env: { ...process.env, ...env }, encoding: "utf8" });
  if (res.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed:\n${res.stdout}\n${res.stderr}`);
  }
  return res.stdout;
}

async function freePort() {
  const s = createServer();
  await new Promise((ok) => s.listen(0, "127.0.0.1", ok));
  const { port } = s.address();
  await new Promise((ok) => s.close(ok));
  return port;
}

export async function startHarness() {
  const persist = mkdtempSync(join(tmpdir(), "grimorio-workers-test-"));
  try {
    return await setup(persist);
  } catch (err) {
    rmSync(persist, { recursive: true, force: true });
    rmSync(DEV_VARS, { force: true });
    throw err;
  }
}

async function setup(persist) {
  const port = await freePort();
  const origin = `http://localhost:${port}`;

  // No PHB token: /combate must work with SRD data only
  writeFileSync(DEV_VARS, `BETTER_AUTH_SECRET=${randomBytes(48).toString("base64")}\nPHB_GITHUB_TOKEN=\n`, {
    mode: 0o600,
  });

  run("npx", ["vite", "build", "--mode", MODE], { LOCAL_ORIGIN: origin });
  run("npx", ["cf", "d1", "migrations", "apply", LOCAL_D1_ID, "--local", "--persist-to", persist, "--dir", "migrations"]);

  // `cf d1 query` has no local mode: seed through a one-off migration
  // directory tracked in its own bookkeeping table.
  const hash = await hashPassword(ADMIN.password);
  const now = new Date().toISOString();
  const past = new Date(Date.now() - 86_400_000).toISOString();
  const q = (v) => `'${String(v).replaceAll("'", "''")}'`;
  const seedDir = join(persist, "seed");
  mkdirSync(seedDir);
  writeFileSync(
    join(seedDir, "0001_seed.sql"),
    [
      `INSERT INTO users (id, username, display_username, name, email, email_verified, is_admin, created_at, updated_at) VALUES (${q(ADMIN.id)}, ${q(ADMIN.username.toLowerCase())}, ${q(ADMIN.username)}, ${q(ADMIN.username)}, ${q(`${ADMIN.id}@users.invalid`)}, 0, 1, ${q(now)}, ${q(now)});`,
      `INSERT INTO auth_account (id, accountId, providerId, userId, password, createdAt, updatedAt) VALUES (${q(randomUUID())}, ${q(ADMIN.id)}, 'credential', ${q(ADMIN.id)}, ${q(hash)}, ${q(now)}, ${q(now)});`,
      `INSERT INTO invite_codes (code, note, created_by, expires_at, created_at) VALUES (${q(EXPIRED_INVITE)}, 'expired', ${q(ADMIN.id)}, ${q(past)}, ${q(past)});`,
    ].join("\n")
  );
  run("npx", ["cf", "d1", "migrations", "apply", LOCAL_D1_ID, "--local", "--persist-to", persist, "--dir", seedDir, "--table", "test_seed_migrations"]);

  const child = spawn("npx", ["vite", "preview", "--port", String(port), "--strictPort", "--host", "127.0.0.1"], {
    cwd: ROOT,
    env: { ...process.env, CF_PERSIST_TO: persist, CF_TEST_PREVIEW_HOSTS: "1" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  let output = "";
  child.stdout.on("data", (d) => (output += d));
  child.stderr.on("data", (d) => (output += d));

  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      const res = await fetch(`${origin}/api/auth/ok`);
      if (res.ok) break;
    } catch {}
    if (Date.now() > deadline) throw new Error(`preview did not start:\n${output}`);
    await new Promise((r) => setTimeout(r, 300));
  }

  return {
    origin,
    port,
    persist,
    logs: () => output,
    async stop() {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {}
      rmSync(persist, { recursive: true, force: true });
      rmSync(DEV_VARS, { force: true });
    },
  };
}

const rand = () => Math.floor(Math.random() * 254) + 1;

/** Minimal cookie-keeping client. */
export class Client {
  constructor(origin, { host, ip } = {}) {
    this.origin = origin;
    this.host = host;
    // Better Auth rate-limits per client IP (cf-connecting-ip): give each
    // client its own address so unrelated tests don't share a bucket.
    this.ip = ip ?? `10.${rand()}.${rand()}.${rand()}`;
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  async request(path, { method = "GET", body, headers = {}, origin } = {}) {
    const h = {
      // origin: null sends no Origin header at all
      origin: origin === undefined ? (this.host ? `https://${this.host}` : this.origin) : origin,
      "cf-connecting-ip": this.ip,
      ...headers,
    };
    if (h.origin === null) delete h.origin;
    if (this.host) h.host = this.host;
    if (this.cookies.size) h.cookie = this.cookieHeader();
    let payload;
    if (body !== undefined) {
      h["content-type"] = "application/json";
      payload = typeof body === "string" ? body : JSON.stringify(body);
    }
    const res = await fetch(this.origin + path, { method, headers: h, body: payload, redirect: "manual" });
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1).trim();
      const expired = attrs.some((a) => /max-age=0/i.test(a)) || value === "";
      if (expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await res.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {}
    return { status: res.status, data, headers: res.headers };
  }

  signIn(username, password) {
    return this.request("/api/auth/sign-in/username", { method: "POST", body: { username, password } });
  }
}
