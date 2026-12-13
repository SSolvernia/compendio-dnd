# AGENTS.md: working rules for this repository

Compendio D&D 2024 is Next.js App Router code running on Cloudflare Workers
through Vinext, with D1 and Better Auth. Read `docs/cloudflare.md` before
changing infrastructure, auth or data code, and `README.md` for the content
rules (SRD only in Git; PHB 2024 data only in the private repo).

## Commands

- Setup and dev server: `npm ci`, `cp .dev.vars.example .dev.vars`,
  `npm run db:migrate:local`, `npm run admin:create -- --target local`, then
  `npm run dev` (http://localhost:3000, local workerd).
- Tests: `npm run test:workers` builds the Worker and runs the end-to-end
  tests in workerd with a throwaway local D1.
- Deploy: `npm run build:production`, then `npm run deploy` (guarded).
  Workers Builds normally deploys `main`.
- Node version: `.node-version`. Package manager: npm with `package-lock.json`.
- Next.js APIs come from Vinext's shims, not from `next build`; check
  `node_modules/vinext/README.md` before using a newer Next.js feature.

## Rules

- **Config.** `cloudflare.config.ts` is authoritative.
  - Production IDs appear only in `production` mode; local and test modes use
    the local-only D1 ID. Never enable remote bindings.
  - `CUTOVER` gates the custom domain.
- **Provisioning.** Deploy with `--no-provision`. Do not create, rename or
  delete Cloudflare resources from code paths. Other Workers and D1 databases
  in the account belong to other projects.
- **Secrets.** `BETTER_AUTH_SECRET` and `PHB_GITHUB_TOKEN` are Worker secrets
  (`npx cf workers secrets update`). Local values go in `.dev.vars`
  (gitignored). Never put secrets in Git, build variables or client code.
- **Database.** Every schema change is a new numbered SQL file in
  `migrations/`, applied by hand (`npx cf d1 migrations apply <id> --dir
  migrations`), never as part of a deploy. Keep `LIKE`/`GLOB` CHECK patterns
  at 50 bytes or less (D1 limit).
- **Authorization.** Route handlers and pages take the user id only from the
  session (`requireApiUser`, `requireUser`, `requireAdmin`) and scope every
  query by it. Request bodies never choose `user_id`. Version/preview hosts are
  read-only (`src/lib/server/hosts.js`). Accounts exist only through invite
  codes; keep public sign-up and the other Better Auth endpoints closed
  (`ALLOWED_AUTH_ENDPOINTS`).
- **Copyright.** Only SRD 5.2.1 content is versioned. PHB 2024 data is read on
  the server from the private repo (`src/lib/phb`) and only reaches signed-in
  users (`/combate` props, and `/api/phb/subclases/<class>` plus `/api/phb/origenes`
  for the sheet). Never import `src/data/phb/` from code that a build
  bundles; the deploy guard scans the output for it.
- **React.** Do not add `useEffect` without the owner's approval. Prefer
  derived state, event handlers and `useSyncExternalStore`.
- **Naming.** Code identifiers and file names in English; UI text and SRD data
  keys in Spanish.
- **Data scripts** (`scripts/create-admin.mjs`, `scripts/d1/`). Private output
  only under `~/.grimorio` (0700/0600). Never print row values, password
  hashes or passwords.
- **Git.** Do not push without the owner's explicit approval. Never
  force-push. Check staged files for secrets and private data.
