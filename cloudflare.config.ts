import { bindings, defineConfig, defineWorker } from "cf/config";

// Authoritative Worker configuration (identity, compatibility, bindings, assets,
// secrets and the production-only domain). See docs/cloudflare.md.
//
// Modes:
//   production  -> `npm run build:production` (CI / Workers Builds) and deploys
//   anything else (development, local-preview, workers-test) -> isolated local
//   D1 state; never the production database ID or the custom domain.

const WORKER_NAME = "grimorio";
const ACCOUNT_ID = "1548d6c36d5e1680201354decc80f017";
const PRODUCTION_HOST = "grimorio.solvernia.dev";
// Filled in once the production D1 database exists (see docs/cloudflare.md).
const PRODUCTION_D1_ID = "00000000-0000-0000-0000-000000000000";
// Local-only simulation ID (never a real database). `cf d1 ... --local` needs an ID.
const LOCAL_D1_ID = "00000000-0000-4000-8000-00000000d00d";
// Native version/preview URLs: <prefix>-grimorio.<subdomain>.workers.dev
const PREVIEW_HOST_SUFFIX = `-${WORKER_NAME}.esepineda.workers.dev`;

// Production switch. While true, production deploys attach the custom domain.
// Setting it to false (and deploying) detaches it without touching the data.
const CUTOVER = false;

export default defineConfig(({ mode }) => {
  const production = mode === "production";
  // Integration tests run on another port and set LOCAL_ORIGIN at build time
  const origin = production
    ? `https://${PRODUCTION_HOST}`
    : process.env.LOCAL_ORIGIN || "http://localhost:3000";

  return {
    accountId: ACCOUNT_ID,
    worker: defineWorker({
      name: WORKER_NAME,
      entrypoint: "./worker/index.js",
      compatibilityDate: "2026-12-11",
      compatibilityFlags: ["nodejs_compat"],
      assets: {
        htmlHandling: "none",
        notFoundHandling: "none",
        runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
      },
      // No <name>.<subdomain>.workers.dev hostname; version URLs stay enabled
      workersDev: false,
      previewUrls: true,
      domains: production && CUTOVER ? [PRODUCTION_HOST] : [],
      observability: { enabled: true },
      env: {
        ASSETS: bindings.assets(),
        DB: production
          ? bindings.d1({ id: PRODUCTION_D1_ID })
          : bindings.d1({ id: LOCAL_D1_ID, dev: { remote: false } }),
        PRODUCTION_HOST: bindings.text(PRODUCTION_HOST),
        PREVIEW_HOST_SUFFIX: bindings.text(PREVIEW_HOST_SUFFIX),
        BETTER_AUTH_URL: bindings.text(origin),
        ALLOW_LOCALHOST: bindings.text(production ? "false" : "true"),
        // Runtime secrets (set with `npx cf workers secrets update`, never in Git)
        BETTER_AUTH_SECRET: bindings.secret(),
        // Fine-grained, read-only token for the private PHB repo (optional: without
        // it /turno works with SRD data only)
        PHB_GITHUB_TOKEN: bindings.secret(),
      },
    }),
  };
});
