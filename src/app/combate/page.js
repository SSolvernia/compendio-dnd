import { requireUser } from "@/lib/server/auth";
import { getDB } from "@/lib/server/env";
import { getSheet, listSheets } from "@/lib/server/data/sheets";
import { getPhbSubclasses } from "@/lib/phb";
import TurnPlanner from "@/components/turn/TurnPlanner";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Combate",
  robots: { index: false, follow: false },
};

// Private section (any signed-in account): the PHB data only leaves the server,
// as props, after the session check.
export default async function CombatPage({ searchParams }) {
  const { ficha } = await searchParams;
  const user = await requireUser(ficha ? `/combate?ficha=${ficha}` : "/combate");
  const db = getDB();
  const [sheets, extraSubclasses] = await Promise.all([listSheets(db, user.id), getPhbSubclasses()]);
  // Explicit choice, or the most recently updated sheet.
  const sheetId = typeof ficha === "string" ? ficha : sheets[0]?.id;
  const sheet = sheetId ? await getSheet(db, user.id, sheetId) : null;

  return (
    <TurnPlanner
      key={sheet ? `${sheet.id}:${sheet.updatedAt}` : "none"}
      sheets={sheets}
      sheet={sheet}
      extraSubclasses={extraSubclasses}
    />
  );
}
