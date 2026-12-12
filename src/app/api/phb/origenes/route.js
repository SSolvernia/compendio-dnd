import { getPhbBackgrounds, getPhbFeats } from "@/lib/phb";
import { json, requireApiUser, serverError } from "@/lib/server/http";

// PHB 2024 backgrounds and origin feats for the character sheet. Signed-in accounts
// only: copyrighted data from a private repo, never in a public or cacheable page
// (private, no-store; the service worker skips /api).
export async function GET(request) {
  const { error } = await requireApiUser(request);
  if (error) return error;
  try {
    const [backgrounds, feats] = await Promise.all([getPhbBackgrounds(), getPhbFeats()]);
    return json({ backgrounds, feats });
  } catch (err) {
    return serverError("phb origins", err);
  }
}
