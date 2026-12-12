// Player's Handbook 2024 subclasses (NOT SRD, copyrighted). They are NOT in this public
// repo: they live in the private repo SSolvernia/compendio-dnd-phb and are read here, on
// the server, only by the signed-in /turno page (passed down as props after the session
// check). Server-only so it can never end up in a client bundle.
//
// Sources, in order:
//   1. GitHub API with the PHB_GITHUB_TOKEN Worker secret (fine-grained, read-only on
//      the private repo), cached in the isolate for an hour.
//   2. `npm run dev` only: the gitignored local copy in src/data/phb/subclases. The
//      glob sits behind import.meta.env.DEV, so builds never bundle those files.
//   3. Nothing → /turno works with SRD data only.
import "server-only";
import { env } from "cloudflare:workers";

export const CLASS_SLUGS = [
  "barbaro", "bardo", "brujo", "clerigo", "druida", "explorador",
  "guerrero", "hechicero", "mago", "monje", "paladin", "picaro",
];
const REPO = "SSolvernia/compendio-dnd-phb";
const CACHE_MS = 60 * 60 * 1000; // re-read GitHub at most once an hour per isolate

let cache = null; // { at, data }

const isSubclassList = (data) =>
  Array.isArray(data) && data.every((s) => s && typeof s.slug === "string" && typeof s.claseSlug === "string");

async function fromGitHub(token) {
  const lists = await Promise.all(
    CLASS_SLUGS.map(async (slug) => {
      const res = await fetch(`https://api.github.com/repos/${REPO}/contents/subclases/${slug}.json`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github.raw+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "grimorio-worker",
        },
      });
      if (!res.ok) throw new Error(`GitHub ${res.status} en subclases/${slug}.json`);
      const data = await res.json();
      if (!isSubclassList(data)) throw new Error(`Formato inválido en subclases/${slug}.json`);
      return data;
    })
  );
  return lists.flat();
}

function fromLocalDev() {
  if (!import.meta.env.DEV) return [];
  const modules = import.meta.glob("../../data/phb/subclases/*.json", { eager: true, import: "default" });
  return Object.values(modules).filter(isSubclassList).flat();
}

// Never throws: on failure /turno falls back to SRD-only data.
export async function getPhbSubclasses() {
  const token = env.PHB_GITHUB_TOKEN;
  if (!token) return fromLocalDev();
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  try {
    const data = await fromGitHub(token);
    cache = { at: Date.now(), data };
    return data;
  } catch (error) {
    console.error("[phb] No se pudieron leer las subclases del repo privado:", error.message);
    return cache?.data ?? [];
  }
}
