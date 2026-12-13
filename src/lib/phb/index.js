// Player's Handbook 2024 data (NOT SRD, copyrighted): subclasses, backgrounds and origin
// feats. They are NOT in this public repo: they live in the private repo
// SSolvernia/compendio-dnd-phb and are read here, on the server, only for signed-in
// users (/combate props and the /api/phb/* routes). Server-only so it can never end up in
// a client bundle.
//
// Sources, in order:
//   1. GitHub API with the PHB_GITHUB_TOKEN Worker secret (fine-grained, read-only on
//      the private repo), cached in the isolate for an hour.
//   2. `npm run dev` only: the gitignored local copy in src/data/phb. The globs sit
//      behind import.meta.env.DEV, so builds never bundle those files.
//   3. Nothing → the app works with SRD data only.
import "server-only";
import { env } from "cloudflare:workers";

export const CLASS_SLUGS = [
  "barbaro", "bardo", "brujo", "clerigo", "druida", "explorador",
  "guerrero", "hechicero", "mago", "monje", "paladin", "picaro",
];
const REPO = "SSolvernia/compendio-dnd-phb";
const CACHE_MS = 60 * 60 * 1000; // re-read GitHub at most once an hour per isolate

const caches = new Map(); // key -> { at, data }

const hasSlugs = (data, extra = () => true) =>
  Array.isArray(data) && data.every((x) => x && typeof x.slug === "string" && extra(x));
const isSubclassList = (data) => hasSlugs(data, (s) => typeof s.claseSlug === "string");
const isBackgroundList = (data) => hasSlugs(data, (b) => typeof b.nombre === "string" && Array.isArray(b.caracteristicas));
const isFeatList = (data) => hasSlugs(data, (f) => typeof f.nombre === "string" && typeof f.descripcion === "string");

async function readRepoFile(token, path, isValid) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.raw+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "grimorio-worker",
    },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status} en ${path}`);
  const data = await res.json();
  if (!isValid(data)) throw new Error(`Formato inválido en ${path}`);
  return data;
}

// Local dev copy. Each glob is a literal so Vite can resolve it; all of them are dropped
// from production builds because they sit behind import.meta.env.DEV.
function fromLocalDev(key) {
  if (!import.meta.env.DEV) return [];
  if (key === "subclases") {
    const modules = import.meta.glob("../../data/phb/subclases/*.json", { eager: true, import: "default" });
    return Object.values(modules).filter(isSubclassList).flat();
  }
  const modules = import.meta.glob("../../data/phb/*.json", { eager: true, import: "default" });
  const data = modules[`../../data/phb/${key}.json`];
  const valid = key === "trasfondos" ? isBackgroundList : isFeatList;
  return valid(data) ? data : [];
}

// Never throws: on failure the caller falls back to SRD-only data.
async function load(key, fetchAll) {
  const token = env.PHB_GITHUB_TOKEN;
  if (!token) return fromLocalDev(key);
  const cached = caches.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.data;
  try {
    const data = await fetchAll(token);
    caches.set(key, { at: Date.now(), data });
    return data;
  } catch (error) {
    console.error(`[phb] No se pudo leer ${key} del repo privado:`, error.message);
    return cached?.data ?? [];
  }
}

export function getPhbSubclasses() {
  return load("subclases", async (token) => {
    const lists = await Promise.all(
      CLASS_SLUGS.map((slug) => readRepoFile(token, `subclases/${slug}.json`, isSubclassList))
    );
    return lists.flat();
  });
}

export function getPhbBackgrounds() {
  return load("trasfondos", (token) => readRepoFile(token, "trasfondos.json", isBackgroundList));
}

export function getPhbFeats() {
  return load("dotes", (token) => readRepoFile(token, "dotes.json", isFeatList));
}
