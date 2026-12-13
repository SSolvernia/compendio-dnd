// End-to-end tests against the built Worker running in local workerd with a
// real local D1 binding. Run with `npm run test:workers` (it builds first).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import { ADMIN, Client, EXPIRED_INVITE, startHarness } from "./harness.mjs";

let h;
let admin;
const ALICE = { username: "Alice", password: "alice-pass-1" };
const BOB = { username: "bob.the_2nd", password: "bob-pass-12" };
const PREVIEW_HOST = "abc123-grimorio.esepineda.workers.dev";

/** Raw request with an arbitrary Host header (fetch cannot override Host). */
function rawRequest(port, { host, method = "GET", path, body, cookie, headers = {} }) {
  return new Promise((ok, fail) => {
    const payload = body ? JSON.stringify(body) : undefined;
    const req = httpRequest(
      {
        host: "127.0.0.1",
        port,
        method,
        path,
        headers: {
          host,
          origin: `https://${host}`,
          ...(payload ? { "content-type": "application/json", "content-length": Buffer.byteLength(payload) } : {}),
          ...(cookie ? { cookie } : {}),
          ...headers,
        },
      },
      (res) => {
        let data = "";
        res.on("data", (d) => (data += d));
        res.on("end", () => ok({ status: res.statusCode, data, headers: res.headers }));
      }
    );
    req.on("error", fail);
    if (payload) req.write(payload);
    req.end();
  });
}

async function newInvite(client, body = {}) {
  const res = await client.request("/api/admin/invites", { method: "POST", body });
  assert.equal(res.status, 201, JSON.stringify(res.data));
  assert.match(res.data.code, /^[A-HJ-NP-Z2-9]{10}$/);
  return res.data.code;
}

function register(user, code) {
  return new Client(h.origin).request("/api/register", {
    method: "POST",
    body: { username: user.username, password: user.password, code },
  });
}

async function signedIn(user) {
  const c = new Client(h.origin);
  const res = await c.signIn(user.username, user.password);
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return c;
}

const character = (name, extra = {}) => ({
  identity: { name, classSlug: "monje", level: 3, speciesSlug: "", backgroundSlug: "" },
  abilities: { FUE: 10, DES: 16, CON: 12, INT: 10, SAB: 15, CAR: 8 },
  ...extra,
});

before(async () => {
  h = await startHarness();
  admin = await signedIn(ADMIN);
}, { timeout: 240_000 });

after(async () => {
  await h?.stop();
});

describe("public pages and headers", () => {
  test("compendium pages render for anonymous visitors with security headers", async () => {
    const anon = new Client(h.origin);
    for (const path of ["/", "/grimorio", "/clases", "/clases/monje", "/clases/bardo", "/personaje", "/manifest.webmanifest", "/sw.js"]) {
      const res = await anon.request(path);
      assert.equal(res.status, 200, path);
    }
    const res = await anon.request("/");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal((await anon.request("/no-existe")).status, 404);
  });

  test("private pages redirect anonymous visitors to sign in", async () => {
    const anon = new Client(h.origin);
    for (const [path, next] of [["/cuenta", "/cuenta"], ["/combate", "/combate"]]) {
      const res = await anon.request(path);
      assert.ok([302, 303, 307, 308].includes(res.status), `${path} ${res.status}`);
      assert.equal(res.headers.get("location"), `/entrar?next=${encodeURIComponent(next)}`);
      assert.match(res.headers.get("cache-control") || "", /no-store/);
    }
    // Old name: /turno is a permanent redirect to /combate, query included.
    const old = await anon.request("/turno?ficha=abc");
    assert.ok([301, 308].includes(old.status), `/turno ${old.status}`);
    assert.equal(new URL(old.headers.get("location"), h.origin).pathname + new URL(old.headers.get("location"), h.origin).search, "/combate?ficha=abc");
    assert.equal((await anon.request("/admin")).status, 404);
    assert.equal((await anon.request("/personaje/00000000-0000-4000-8000-000000000000")).status, 307);
  });

  test("anonymous session is empty and protected APIs refuse", async () => {
    const anon = new Client(h.origin);
    const session = await anon.request("/api/session");
    assert.equal(session.status, 200);
    assert.deepEqual(session.data, { user: null, favorites: [] });
    assert.match(session.headers.get("cache-control"), /no-store/);
    assert.equal((await anon.request("/api/sheets")).status, 401);
    assert.equal((await anon.request("/api/favorites", { method: "POST", body: { spellId: "amistad", favorite: true } })).status, 401);
    assert.equal((await anon.request("/api/admin/invites", { method: "POST", body: {} })).status, 401);
    assert.equal((await anon.request("/api/phb/subclases/bardo")).status, 401);
    assert.equal((await anon.request("/api/phb/origenes")).status, 401);
  });
});

describe("authentication", () => {
  test("username sign-in is case-insensitive and returns the admin flag", async () => {
    const c = new Client(h.origin);
    const res = await c.signIn("SHIRU", ADMIN.password);
    assert.equal(res.status, 200);
    const session = await c.request("/api/session");
    assert.equal(session.data.user.username, "shiru");
    assert.equal(session.data.user.displayUsername, "Shiru");
    assert.equal(session.data.user.isAdmin, true);
    assert.equal(session.data.user.email, undefined, "the synthetic e-mail is never exposed");
  });

  test("wrong password and unknown user are rejected alike", async () => {
    const c = new Client(h.origin);
    assert.equal((await c.signIn("Shiru", "wrong-password")).status, 401);
    assert.equal((await c.signIn("nadie", "wrong-password")).status, 401);
    assert.equal(c.cookies.size, 0);
  });

  test("only the allow-listed Better Auth endpoints exist", async () => {
    const anon = new Client(h.origin);
    const blocked = [
      ["POST", "/api/auth/sign-up/email", { email: "x@y.z", password: "12345678", name: "x" }],
      ["POST", "/api/auth/sign-in/email", { email: "x@y.z", password: "12345678" }],
      ["POST", "/api/auth/update-user", { name: "x" }],
      ["POST", "/api/auth/is-username-available", { username: "shiru" }],
      ["POST", "/api/auth/request-password-reset", { email: "x@y.z" }],
      ["GET", "/api/auth/list-sessions"],
    ];
    for (const [method, path, body] of blocked) {
      assert.equal((await anon.request(path, { method, body })).status, 404, path);
    }
  });

  test("sign-out revokes the session on the server", async () => {
    const c = await signedIn(ADMIN);
    const stolen = c.cookieHeader();
    assert.equal((await c.request("/api/auth/sign-out", { method: "POST", body: {} })).status, 200);
    const replay = await new Client(h.origin).request("/api/session", { headers: { cookie: stolen } });
    assert.equal(replay.data.user, null);
  });
});

describe("invites and registration", () => {
  test("only admins create invites", async () => {
    const code = await newInvite(admin, { note: "Alice", days: 7 });
    const list = await admin.request("/api/admin/invites");
    const row = list.data.invites.find((i) => i.code === code);
    assert.equal(row.note, "Alice");
    assert.ok(row.expires_at > new Date().toISOString());

    assert.equal((await register(ALICE, code)).status, 200);
    const alice = await signedIn(ALICE);
    assert.equal((await alice.request("/api/admin/invites", { method: "POST", body: {} })).status, 404);
    assert.equal((await alice.request("/api/admin/invites")).status, 404);
    assert.equal((await alice.request("/admin")).status, 404);
    const session = await alice.request("/api/session");
    assert.equal(session.data.user.isAdmin, false);
    assert.equal(session.data.user.displayUsername, "Alice");
  });

  test("a code works once, even under a race", async () => {
    const code = await newInvite(admin);
    const results = await Promise.all(
      ["racer_a", "racer_b", "racer_c"].map((username) => register({ username, password: "racer-pass-1" }, code))
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 400, 400]);
    assert.equal((await register({ username: "late_one", password: "racer-pass-1" }, code)).status, 400);
  });

  test("expired, unknown and malformed codes are refused", async () => {
    for (const code of [EXPIRED_INVITE, "ABCDEFGHJK", "", "nope"]) {
      const res = await register({ username: "someone", password: "some-pass-1" }, code);
      assert.equal(res.status, 400, code);
    }
  });

  test("username and password rules; a refused registration keeps the code", async () => {
    const code = await newInvite(admin);
    const cases = [
      { username: "alice", password: "another-pass-1" }, // taken (case-insensitive)
      { username: "ab", password: "another-pass-1" }, // too short
      { username: "con espacio", password: "another-pass-1" },
      { username: "ñandú", password: "another-pass-1" },
      { username: "valid_name", password: "short" },
    ];
    for (const user of cases) {
      assert.equal((await register(user, code)).status, 400, JSON.stringify(user));
    }
    // Lower-case input of the invite still works; the code was never consumed
    assert.equal((await register(BOB, code.toLowerCase())).status, 200);
    await signedIn({ username: "BOB.THE_2ND", password: BOB.password });
  });

  test("revoking only works on unused codes", async () => {
    const unused = await newInvite(admin);
    assert.equal((await admin.request(`/api/admin/invites/${unused}`, { method: "DELETE" })).status, 200);
    assert.equal((await register({ username: "ghost", password: "ghost-pass-1" }, unused)).status, 400);
    const used = (await admin.request("/api/admin/invites")).data.invites.find((i) => i.used_by_name === "Alice");
    assert.equal((await admin.request(`/api/admin/invites/${used.code}`, { method: "DELETE" })).status, 404);
  });
});

describe("character sheets", () => {
  test("create, list, read, update and delete own sheets", async () => {
    const alice = await signedIn(ALICE);
    const created = await alice.request("/api/sheets", { method: "POST", body: { character: character("Kaito") } });
    assert.equal(created.status, 201);
    const { id, updatedAt } = created.data;

    const list = await alice.request("/api/sheets");
    assert.deepEqual(list.data.sheets.map((s) => [s.id, s.name, s.classSlug, s.level]), [[id, "Kaito", "monje", 3]]);

    const read = await alice.request(`/api/sheets/${id}`);
    assert.equal(read.data.character.abilities.DES, 16);
    assert.equal(read.data.character.version, 2);

    const updated = await alice.request(`/api/sheets/${id}`, {
      method: "PUT",
      body: { baseUpdatedAt: updatedAt, character: character("Kaito el Sabio", { notes: "x".repeat(1000) }) },
    });
    assert.equal(updated.status, 200);
    assert.ok(updated.data.updatedAt > updatedAt);

    // A stale tab cannot overwrite the newer version
    const stale = await alice.request(`/api/sheets/${id}`, {
      method: "PUT",
      body: { baseUpdatedAt: updatedAt, character: character("Viejo") },
    });
    assert.equal(stale.status, 409);
    assert.equal((await alice.request(`/api/sheets/${id}`)).data.character.identity.name, "Kaito el Sabio");

    const page = await alice.request(`/personaje/${id}`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("cache-control"), /no-store/);

    assert.equal((await alice.request(`/api/sheets/${id}`, { method: "DELETE" })).status, 200);
    assert.equal((await alice.request(`/api/sheets/${id}`)).status, 404);
  });

  test("unknown keys are dropped and oversized sheets refused", async () => {
    const alice = await signedIn(ALICE);
    const res = await alice.request("/api/sheets", {
      method: "POST",
      body: { character: { ...character("Limpia"), user_id: ADMIN.id, evil: "<script>" } },
    });
    assert.equal(res.status, 201);
    const read = await alice.request(`/api/sheets/${res.data.id}`);
    assert.equal(read.data.character.evil, undefined);
    assert.equal(read.data.character.user_id, undefined);

    const big = await alice.request("/api/sheets", {
      method: "POST",
      body: { character: character("Enorme", { notes: "ñ".repeat(300_000) }) },
    });
    assert.equal(big.status, 413);
    await alice.request(`/api/sheets/${res.data.id}`, { method: "DELETE" });
  });

  test("a sheet close to the 512 KB cap round-trips through D1", async () => {
    const alice = await signedIn(ALICE);
    const notes = "a".repeat(500_000);
    const res = await alice.request("/api/sheets", { method: "POST", body: { character: character("Grande", { notes }) } });
    assert.equal(res.status, 201, JSON.stringify(res.data));
    const read = await alice.request(`/api/sheets/${res.data.id}`);
    assert.equal(read.data.character.notes.length, notes.length);
    await alice.request(`/api/sheets/${res.data.id}`, { method: "DELETE" });
  });

  test("tenant isolation: other users see nothing and change nothing", async () => {
    const alice = await signedIn(ALICE);
    const bob = await signedIn(BOB);
    const { data } = await alice.request("/api/sheets", { method: "POST", body: { character: character("Privada") } });
    const id = data.id;

    assert.equal((await bob.request(`/api/sheets/${id}`)).status, 404);
    assert.equal((await bob.request(`/personaje/${id}`)).status, 404);
    assert.equal(
      (await bob.request(`/api/sheets/${id}`, { method: "PUT", body: { character: character("Robada") } })).status,
      404
    );
    assert.equal((await bob.request(`/api/sheets/${id}`, { method: "DELETE" })).status, 404);
    assert.deepEqual((await bob.request("/api/sheets")).data.sheets, []);
    assert.equal((await admin.request(`/api/sheets/${id}`)).status, 404, "admins don't read other sheets either");

    const turn = await bob.request(`/combate?ficha=${id}`);
    assert.equal(turn.status, 200);
    assert.doesNotMatch(turn.data, /Privada/);

    assert.equal((await alice.request(`/api/sheets/${id}`)).data.character.identity.name, "Privada");
  });

  test("/combate and /cuenta render the signed-in user's sheets, never cached", async () => {
    const alice = await signedIn(ALICE);
    await alice.request("/api/sheets", { method: "POST", body: { character: character("Turnera") } });
    const turn = await alice.request("/combate");
    assert.equal(turn.status, 200);
    assert.match(turn.data, /Turnera/);
    assert.match(turn.headers.get("cache-control"), /private, no-store/);
    const account = await alice.request("/cuenta");
    assert.equal(account.status, 200);
    assert.match(account.data, /Turnera/);
    assert.match(account.data, /Alice/);
    assert.match(account.headers.get("cache-control"), /private, no-store/);
  });

  test("PHB subclasses are served per class to signed-in accounts only, never cached", async () => {
    const alice = await signedIn(ALICE);
    const res = await alice.request("/api/phb/subclases/bardo");
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data.subclasses));
    assert.ok(res.data.subclasses.every((s) => s.claseSlug === "bardo"));
    assert.match(res.headers.get("cache-control"), /private, no-store/);
    assert.equal((await alice.request("/api/phb/subclases/nigromante")).status, 404);
    assert.equal((await alice.request("/api/phb/subclases/..%2Fsecretos")).status, 404);
    const origins = await alice.request("/api/phb/origenes");
    assert.equal(origins.status, 200);
    assert.ok(Array.isArray(origins.data.backgrounds) && Array.isArray(origins.data.feats));
    assert.match(origins.headers.get("cache-control"), /private, no-store/);
  });
});

describe("favorite spells", () => {
  test("toggle, idempotency, validation and isolation", async () => {
    const alice = await signedIn(ALICE);
    const bob = await signedIn(BOB);
    const fav = (c, spellId, favorite) => c.request("/api/favorites", { method: "POST", body: { spellId, favorite } });

    assert.equal((await fav(alice, "amistad", true)).status, 200);
    assert.equal((await fav(alice, "amistad", true)).status, 200);
    assert.equal((await fav(alice, "agarre-electrizante", true)).status, 200);
    assert.equal((await fav(alice, "no-existe", true)).status, 400);
    assert.equal((await fav(alice, "amistad", "yes")).status, 400);

    assert.deepEqual((await alice.request("/api/session")).data.favorites.sort(), ["agarre-electrizante", "amistad"]);
    assert.deepEqual((await bob.request("/api/session")).data.favorites, []);

    assert.equal((await fav(alice, "amistad", false)).status, 200);
    assert.deepEqual((await alice.request("/api/session")).data.favorites, ["agarre-electrizante"]);
  });
});

describe("request policy", () => {
  test("state-changing requests need the page's own origin", async () => {
    const alice = await signedIn(ALICE);
    const body = { spellId: "amistad", favorite: true };
    assert.equal((await alice.request("/api/favorites", { method: "POST", body, origin: null })).status, 403);
    assert.equal(
      (await alice.request("/api/favorites", { method: "POST", body, origin: "https://evil.example" })).status,
      403
    );
    const anon = new Client(h.origin);
    assert.equal(
      (await anon.request("/api/auth/sign-in/username", {
        method: "POST",
        body: { username: "shiru", password: ADMIN.password },
        origin: "https://evil.example",
      })).status,
      403
    );
  });

  test("version/preview URLs are read-only and unknown hosts get 404", async () => {
    const home = await rawRequest(h.port, { host: PREVIEW_HOST, path: "/" });
    assert.equal(home.status, 200);

    const signIn = await rawRequest(h.port, {
      host: PREVIEW_HOST,
      method: "POST",
      path: "/api/auth/sign-in/username",
      body: { username: "alice", password: ALICE.password },
    });
    assert.equal(signIn.status, 200, signIn.data);
    const cookie = [].concat(signIn.headers["set-cookie"]).map((c) => c.split(";")[0]).join("; ");

    const session = await rawRequest(h.port, { host: PREVIEW_HOST, path: "/api/session", cookie });
    assert.equal(JSON.parse(session.data).user.username, "alice");

    for (const [method, path, body] of [
      ["POST", "/api/favorites", { spellId: "amistad", favorite: true }],
      ["POST", "/api/sheets", { character: character("Preview") }],
      ["POST", "/api/register", { username: "x", password: "y", code: "z" }],
      ["POST", "/api/auth/change-password", { currentPassword: "a", newPassword: "b" }],
    ]) {
      const res = await rawRequest(h.port, { host: PREVIEW_HOST, method, path, body, cookie });
      assert.equal(res.status, 403, path);
    }

    // vite preview refuses hosts outside allowedHosts itself (403); the Worker
    // answers 404 to any host it does not serve (workers.dev itself, other Workers)
    assert.ok([403, 404].includes((await rawRequest(h.port, { host: "evil.example", path: "/" })).status));
    for (const host of ["grimorio.esepineda.workers.dev", "abc123-otro.esepineda.workers.dev"]) {
      assert.equal((await rawRequest(h.port, { host, path: "/" })).status, 404, host);
    }
  });
});

describe("account management", () => {
  test("change password needs the current one and revokes other sessions", async () => {
    const user = { username: "cambia_pass", password: "first-pass-1" };
    assert.equal((await register(user, await newInvite(admin))).status, 200);
    const tab1 = await signedIn(user);
    const tab2 = await signedIn(user);

    const wrong = await tab1.request("/api/auth/change-password", {
      method: "POST",
      body: { currentPassword: "not-it-123", newPassword: "second-pass-2", revokeOtherSessions: true },
    });
    assert.equal(wrong.status, 400);

    const ok = await tab1.request("/api/auth/change-password", {
      method: "POST",
      body: { currentPassword: user.password, newPassword: "second-pass-2", revokeOtherSessions: true },
    });
    assert.equal(ok.status, 200, JSON.stringify(ok.data));
    assert.equal((await tab1.request("/api/session")).data.user.username, "cambia_pass");
    assert.equal((await tab2.request("/api/session")).data.user, null);
    assert.equal((await new Client(h.origin).signIn(user.username, user.password)).status, 401);
    await signedIn({ ...user, password: "second-pass-2" });
  });

  test("deleting a member cascades to sessions, sheets and favorites; admins are protected", async () => {
    const user = { username: "temporal", password: "temp-pass-1" };
    assert.equal((await register(user, await newInvite(admin))).status, 200);
    const temp = await signedIn(user);
    await temp.request("/api/sheets", { method: "POST", body: { character: character("Efímera") } });
    await temp.request("/api/favorites", { method: "POST", body: { spellId: "amistad", favorite: true } });
    const id = (await temp.request("/api/session")).data.user.id;

    const alice = await signedIn(ALICE);
    assert.equal((await alice.request(`/api/admin/members/${id}`, { method: "DELETE" })).status, 404);
    assert.equal((await admin.request(`/api/admin/members/${ADMIN.id}`, { method: "DELETE" })).status, 404);

    assert.equal((await admin.request(`/api/admin/members/${id}`, { method: "DELETE" })).status, 200);
    assert.equal((await temp.request("/api/session")).data.user, null);
    assert.equal((await new Client(h.origin).signIn(user.username, user.password)).status, 401);
    const adminPage = await admin.request("/admin");
    assert.equal(adminPage.status, 200);
    assert.doesNotMatch(adminPage.data, /Efímera|>temporal</);
  });

  test("sign-in is rate limited per IP", async () => {
    const c = new Client(h.origin, { ip: "10.250.250.250" });
    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await c.signIn("ratelimit", "wrong-password")).status);
    assert.ok(statuses.includes(429), statuses.join(","));
  });
});

describe("backup and recovery", () => {
  test("a D1 backup restores into a fresh database with identical rows", async () => {
    const { spawnSync } = await import("node:child_process");
    const { mkdtempSync, readdirSync, rmSync } = await import("node:fs");
    const { tmpdir, homedir } = await import("node:os");
    const { join } = await import("node:path");
    const { ROOT, LOCAL_D1_ID } = await import("./harness.mjs");
    const run = (args) => spawnSync("node", args, { cwd: ROOT, encoding: "utf8" });

    const before = new Set(readdirSync(join(homedir(), ".grimorio/backups")).filter((d) => d.startsWith("local-")));
    const backup = run(["scripts/d1/backup.mjs", "--target", "local", "--persist-to", h.persist]);
    assert.equal(backup.status, 0, backup.stderr);
    assert.match(backup.stdout, /character_sheets: [1-9]/);
    const dir = readdirSync(join(homedir(), ".grimorio/backups")).find((d) => d.startsWith("local-") && !before.has(d));
    const file = join(homedir(), ".grimorio/backups", dir, "d1-backup.json");

    const fresh = mkdtempSync(join(tmpdir(), "grimorio-restore-"));
    try {
      const migrate = spawnSync(
        "npx",
        ["cf", "d1", "migrations", "apply", LOCAL_D1_ID, "--local", "--persist-to", fresh, "--dir", "migrations"],
        { cwd: ROOT, encoding: "utf8" }
      );
      assert.equal(migrate.status, 0, migrate.stderr);
      const restore = run(["scripts/d1/restore.mjs", file, "--target", "local", "--persist-to", fresh]);
      assert.equal(restore.status, 0, restore.stdout + restore.stderr);
      assert.match(restore.stdout, /restore verified/);
      // Never over live data
      const again = run(["scripts/d1/restore.mjs", file, "--target", "local", "--persist-to", fresh]);
      assert.notEqual(again.status, 0);
    } finally {
      rmSync(fresh, { recursive: true, force: true });
      rmSync(join(homedir(), ".grimorio/backups", dir), { recursive: true, force: true });
    }
  });
});
