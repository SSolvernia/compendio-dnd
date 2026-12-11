// Player's Handbook 2024 subclasses (NOT SRD, copyrighted). They are NOT in this public
// repo: they live in the private repo SSolvernia/compendio-dnd-phb and are read here, on
// the server, only by the password-gated /turno page (passed down as props after the
// access check). Server-only so it can never end up in a client bundle.
//
// Sources, in order:
//   1. GitHub API with PHB_GITHUB_TOKEN (fine-grained, read-only on the private repo).
//   2. Local copy in src/data/phb/subclases (gitignored) for offline development.
//   3. Nothing → /turno works with SRD data only.
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

const CLASS_SLUGS = [
  "barbaro", "bardo", "brujo", "clerigo", "druida", "explorador",
  "guerrero", "hechicero", "mago", "monje", "paladin", "picaro",
];
const REPO = process.env.PHB_GITHUB_REPO || "SSolvernia/compendio-dnd-phb";
const REVALIDATE_SECONDS = 60 * 60; // cached for an hour between GitHub reads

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
        },
        cache: "force-cache",
        next: { revalidate: REVALIDATE_SECONDS, tags: ["phb"] },
      });
      if (!res.ok) throw new Error(`GitHub ${res.status} en subclases/${slug}.json`);
      const data = await res.json();
      if (!isSubclassList(data)) throw new Error(`Formato inválido en subclases/${slug}.json`);
      return data;
    })
  );
  return lists.flat();
}

async function fromLocal() {
  const dir = path.join(process.cwd(), "src", "data", "phb", "subclases");
  const lists = await Promise.all(
    CLASS_SLUGS.map(async (slug) => {
      try {
        const data = JSON.parse(await readFile(path.join(dir, `${slug}.json`), "utf8"));
        return isSubclassList(data) ? data : [];
      } catch {
        return [];
      }
    })
  );
  return lists.flat();
}

// Never throws: on failure /turno falls back to SRD-only data.
export async function getPhbSubclasses() {
  const token = process.env.PHB_GITHUB_TOKEN;
  if (token) {
    try {
      return await fromGitHub(token);
    } catch (error) {
      console.error("[phb] No se pudieron leer las subclases del repo privado:", error.message);
      return [];
    }
  }
  return fromLocal();
}
