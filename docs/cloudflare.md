# Cloudflare: architecture, operations and recovery

The Compendio moved from **Vercel (static Next.js, no database)** to
**Cloudflare Workers (Vinext) + D1 + Better Auth** in December 2026, and gained
invite-only accounts at the same time. This file is the source of truth for how
the app runs, how to deploy it and how to recover it.

> **Status:** see §9 (migration record) for what is live.

## 1. Architecture

| Concern | Before (Vercel) | Now (Cloudflare) | Why |
| --- | --- | --- | --- |
| Runtime | Next.js 16.5 on Vercel | Same App Router code built by **Vinext** (Vite) and served by one Worker (`grimorio`) | Vinext is the default for Next.js on Workers. `npx vinext check` reported 100% compatibility, so OpenNext was not needed. |
| Data | None (sheets lived in memory, exported/imported as JSON, `/turno` remembered one in `localStorage`) | **D1** `grimorio`: users, invite codes, character sheets, favorite spells | The owner asked for per-account storage and to drop the JSON system. The planned Supabase branch (`feature/supabase-accounts`) never had a project, so nothing was transferred. |
| Auth | `/turno` only: shared password (`TURN_ACCESS_PASSWORD`) and an HMAC cookie | **Better Auth** with the `username` plugin; sessions in D1 (`auth_session`), scrypt password hashes | Invite-only accounts. `/turno` now needs any signed-in account (owner's decision). |
| PHB 2024 data | GitHub API with `PHB_GITHUB_TOKEN`, Next fetch cache | Same private repo and token, now a Worker secret; cached in the isolate for 1 h | The data still never enters Git or a bundle (deploy guard, §4). |
| Static assets | Vercel CDN | Workers Static Assets: `/_next/static/*` is served without invoking the Worker | |
| Caching | Static pages | Public compendium pages are cached by Vinext; account pages, `/turno` and `/api/*` send `Cache-Control: private, no-store` and the service worker never caches them | |
| Domain | `compendio-dnd.vercel.app`, `compendio-dnd.losjuan.com` | `grimorio.solvernia.dev`, a **Worker Custom Domain** | `losjuan.com` is not a zone in this Cloudflare account. |
| CI/CD | Vercel Git integration on `main` | **Workers Builds** on `main` only | |

Request flow: Worker (`worker/index.js`) → Vinext → `src/proxy.js` (host
policy, same-origin check for every non-GET request, `no-store` on private
paths) → page or route handler.

Pages and route handlers take the user id **only from the session**
(`requireUser` / `requireAdmin` in `src/lib/server/auth.js`,
`requireApiUser` / `requireApiAdmin` in `src/lib/server/http.js`) and every
query in `src/lib/server/data/*` is scoped by it. The browser never talks to D1.

### Hosts (`src/lib/server/hosts.js`)

- `grimorio.solvernia.dev`: full access.
- Version and preview URLs (`<prefix>-grimorio.esepineda.workers.dev`): they
  use the **production** D1, so they are read-only. Only
  `/api/auth/sign-in/username` and `/api/auth/sign-out` may write, so a
  read-only signed-in smoke test is possible.
- `localhost`: only when `ALLOW_LOCALHOST = "true"` (non-production builds).
- Any other host: `404`. `workers.dev` is disabled (`workersDev: false`).

### Accounts

- Users sign in with a **username** (3–30 characters: letters, digits, `_`,
  `.`; case-insensitive, stored lower-case, displayed as typed) and a password
  (8–128 characters). Better Auth needs an e-mail column, so each user gets a
  synthetic, never-shown `<id>@users.invalid` (enforced by a CHECK).
- There is **no public sign-up**. `POST /api/register` claims an invite code
  and creates the user and its credential in **one D1 batch**; every statement
  is guarded by "code unused and unexpired", so concurrent registrations can
  never share a code, and a trigger forbids re-claiming one.
- Admins (`users.is_admin = 1`, read from D1 on every request) create codes
  (note, expiry 1/7/30 days or never), revoke unused codes and delete
  non-admin members (cascade: sessions, credential, sheets, favorites).
- The first admin, **Shiru**, is created with `scripts/create-admin.mjs`
  (§6). Admin rights are granted only in SQL; there is no UI to promote.
- Only these Better Auth endpoints are exposed: `get-session`,
  `sign-in/username`, `sign-out`, `change-password`, `ok`, `error`.
- Sessions last 30 days, refresh daily, use the
  `__Secure-better-auth.session_token` cookie (HttpOnly, Secure, SameSite=Lax)
  and are revoked on sign-out. Changing the password revokes the other
  sessions.
- Rate limits (stored in D1, per `cf-connecting-ip`): sign-in 10/min,
  change-password 5/min, everything else 100/min.

### Character sheets and favorites

- A sheet is the whole `character` object as JSON text (≤ 512 KB, `json_valid`
  CHECK), normalized by `migrate()` on every save, so unknown keys are dropped.
- Updates are conditional on the `updated_at` the client loaded: a stale tab
  gets `409` instead of overwriting newer changes. A trigger keeps the owner
  immutable.
- Favorites are `(user_id, spell_id)` rows; only ids present in
  `src/data/spells.json` are accepted.

## 2. Resources

Account `1548d6c36d5e1680201354decc80f017` (Workers Paid, shared with other
projects: **never touch their Workers or D1 databases**).

| Resource | Name / ID |
| --- | --- |
| Worker | `grimorio`. Version URLs on, workers.dev off, observability on. |
| D1 | `grimorio`, ID in `cloudflare.config.ts` (`PRODUCTION_D1_ID`) |
| Custom domain | `grimorio.solvernia.dev` (zone `solvernia.dev`), attached only while `CUTOVER = true` |
| Worker secrets | `BETTER_AUTH_SECRET`, `PHB_GITHUB_TOKEN` |

No KV, R2, Images, Durable Objects, Queues or Cron Triggers: nothing in the app
needs them (no file uploads, no scheduled work).

## 3. Configuration

`cloudflare.config.ts` is authoritative. Behavior by Vite mode:

| Mode | Used by | D1 | `BETTER_AUTH_URL` |
| --- | --- | --- | --- |
| `production` | `npm run build:production`, Workers Builds | production ID | `https://grimorio.solvernia.dev` |
| anything else (`development`, `local-preview`, `workers-test`) | dev, local builds, tests | local-only ID `00000000-0000-4000-8000-00000000d00d` | `http://localhost:3000` (or `LOCAL_ORIGIN`) |

`vite.config.ts` sets `remoteBindings: false`, so local runs never reach
Cloudflare resources. Local state lives in `.cloudflare/state` (gitignored).

Secrets:

- Production values exist only as Worker secrets. They were set on the first
  deploy with `npm run deploy -- --secrets-file <0600 file outside the repo>`
  (file deleted right after). Change one later with
  `npx cf workers secrets update <NAME> --worker grimorio --type secret_text`
  or several at once with `npx cf workers secrets bulk-edit --worker grimorio --file <json>`;
  never put a value on the command line or in a committed file.
- Local values go in `.dev.vars` (gitignored); see `.dev.vars.example`.
- Secrets are never build-time variables.
- Rotating `BETTER_AUTH_SECRET` signs everyone out.
- `PHB_GITHUB_TOKEN` is a fine-grained, read-only token on
  `SSolvernia/compendio-dnd-phb`. Without it `/turno` shows SRD data only.

## 4. Deployments

**Workers Builds** (Dashboard → Workers & Pages → grimorio → Settings → Builds):

| Setting | Value |
| --- | --- |
| Repository | `SSolvernia/compendio-dnd` |
| Production branch | `main` |
| Builds for non-production branches | **disabled** |
| Build command | `npm run build:production` |
| Deploy command | `npm run deploy` (runs the `predeploy` guard, then `cf deploy --prebuilt --no-provision`) |
| Node | from `.node-version` |
| Build variables | none |

Manual deploy:

```bash
npm run build:production
npm run deploy
```

The `predeploy` guard (`scripts/check-deploy-build.mjs`) refuses to upload
unless the output is a production build bound to the production D1, with
`ALLOW_LOCALHOST = "false"`, the production `BETTER_AUTH_URL`, workers.dev
off, both secrets declared, domains matching `CUTOVER`, and — when the local
PHB copy exists — no PHB text anywhere in the output.

Schema migrations are **never** part of a deploy. Apply them by hand, before
deploying code that needs them:

```bash
npx cf d1 migrations apply <PRODUCTION_D1_ID> --dir migrations
```

Roll back the Worker: Dashboard → Workers → grimorio → Deployments → choose a
previous version. Data is unaffected.

## 5. Data model (D1)

`migrations/0001_accounts.sql` (users, Better Auth tables, invite codes) and
`migrations/0002_user_data.sql` (sheets, favorites).

| Kind | Storage | Enforced by |
| --- | --- | --- |
| ids | `TEXT` UUID | `CHECK length = 36` |
| timestamps | `TEXT` ISO-8601 UTC with ms (`…T…Z`) | written by the app; text order = time order |
| booleans | `INTEGER` 0/1 | `CHECK IN (0,1)` |
| JSON (sheet) | `TEXT` | `CHECK json_valid` and size |
| password | scrypt `salt:key` (161 chars) in `auth_account.password` | `CHECK` |

Guarantees beyond the app code: unique usernames, single-use invite codes
(trigger), immutable sheet owner (trigger), cascading deletes from `users`,
foreign keys on.

## 6. Admin bootstrap

```bash
# local
npm run admin:create -- --target local
# production (after the migrations)
npm run admin:create -- --target production --confirm-production <PRODUCTION_D1_ID>
```

The script creates the user and its credential in one batch with a random
password and writes it to `~/.grimorio/admin-shiru.txt` (0600); nothing is
printed. Sign in, change the password in `/cuenta → Seguridad`, then delete the
file.

## 7. Backups and recovery

```bash
node scripts/d1/backup.mjs --target production --confirm-production <PRODUCTION_D1_ID>
```

writes a JSON dump of every application table (values and SQLite storage
types) to `~/.grimorio/backups/<target>-<timestamp>/d1-backup.json` (0600) and
prints only counts. Sessions and rate limits are runtime state and are not
backed up.

`scripts/d1/restore.mjs <backup.json> --target local --persist-to <fresh dir>`
(or a fresh production database with `--confirm-production`) restores into an
**empty** database with the migrations applied, then re-exports and compares
every row, value and storage type. It refuses non-empty targets.
`npm run test:workers` rehearses this round trip on every run.

| Situation | Action |
| --- | --- |
| Bad Worker release | Roll back to the previous version in the dashboard. |
| Bad data change in the last 30 days | `npx cf d1 time-travel restore <PRODUCTION_D1_ID> --timestamp <ISO time>` (restores the whole database; back up first). |
| Leave Cloudflare | Set `CUTOVER = false` and deploy (no more writes), run the backup, load the JSON elsewhere. Passwords are Better Auth scrypt hashes. |
| Return to the Vercel version | See §8. |

## 8. Legacy Vercel deployment (rollback only)

The Vercel project `compendio-dnd` (team `juan-ortegas-projects`) still serves
the last pre-migration build (commit `4d5a7f8`) on `compendio-dnd.vercel.app`
and `compendio-dnd.losjuan.com`. It has no database and no accounts, so
returning to it loses access to saved sheets (they stay in D1). Its Git
integration must not build `main` after the migration (see §9). Do not delete
it without the owner's approval.

## 9. Migration record

Dates in UTC. There was no source database: the Vercel app kept sheets in the
browser (localStorage/JSON) and had no accounts, so nothing was exported or
transferred. Users re-enter their sheets after signing in.

| When | Step | Evidence |
| --- | --- | --- |
| before | Vercel baseline | production `dpl_4ohUP1eCsQdWstUbf6yrJSwHxZqs` = commit `4d5a7f8`; page snapshots kept for comparison |
| 2026-12-12, before 00:20 | D1 `grimorio` created (ENAM), migrations 0001–0002 applied by hand | `cf d1 migrations apply` ✅ ✅ |
| 2026-12-12 00:20 | First deploy with `CUTOVER = false`, secrets via `--secrets-file` | version `4da0545e`, no routes; checks on its version URL: public pages 200, private pages redirect, preview host read-only (writes 403), cross-origin 403, admin sign-in, PHB subclasses (36) loaded through the secret |
| 2026-12-12 00:21 | Admin `Shiru` created on production | `admin:create --target production` |
| 2026-12-12 00:22 | Production backup + restore rehearsal into a fresh local D1 | every row, value and type identical |
| 2026-12-12 00:23 | Cutover: `CUTOVER = true`, deploy | version `9e2ff7e8`, custom domain `grimorio.solvernia.dev` (new hostname, Let's Encrypt cert) |
| 2026-12-12 | Production smoke tests | pages 200/307/404 as expected; sign-in, invite create/revoke, sheet create/update/409/delete, favorites, sign-out; invite → register → sign-in → tenant isolation → admin deletes the member (cascade). D1 left with only the admin plus one used invite record |
| 2026-12-12 | Vercel rollback still intact | `compendio-dnd.vercel.app` and `compendio-dnd.losjuan.com` serve pages byte-identical to the baseline |
| pending | Workers Builds connected to `main` | needs the branch merged and pushed |
| pending | Vercel Git auto-deploys paused | needs the owner's approval before the push |

## 10. Testing

- `npm run test:workers`: builds the Worker in `workers-test` mode, serves it
  in local workerd with a fresh D1 and runs the end-to-end checks: public
  pages and headers, redirects, username sign-in, closed Better Auth
  endpoints, sign-out revocation, invite creation/race/expiry/revocation,
  registration rules, sheet CRUD with version conflicts, size limits, tenant
  isolation, favorites, CSRF, preview/unknown hosts, password change, member
  deletion cascade, rate limiting and the backup/restore round trip.

## 11. Costs

Within the Workers Paid allowance the account already pays for ($5/month):
Worker requests and CPU, D1 reads/writes and storage (well under 1 MB). No
paid add-ons.
