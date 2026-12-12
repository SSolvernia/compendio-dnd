import { CLASS_SLUGS, getPhbSubclasses } from "@/lib/phb";
import { fail, json, requireApiUser, serverError } from "@/lib/server/http";

// PHB 2024 subclasses of one class, for the character sheet. Signed-in accounts only:
// the data is copyrighted and lives in a private repo, so it never goes into a public
// or cacheable page (the response is private, no-store and the service worker skips /api).
export async function GET(request, { params }) {
  const { error } = await requireApiUser(request);
  if (error) return error;
  const { clase } = await params;
  if (!CLASS_SLUGS.includes(clase)) return fail("Clase no encontrada", 404, "not_found");
  try {
    const all = await getPhbSubclasses();
    return json({ subclasses: all.filter((s) => s.claseSlug === clase) });
  } catch (err) {
    return serverError("phb subclasses", err);
  }
}
