import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTurnAccess } from "@/lib/turn-access";
import { getPhbSubclasses } from "@/lib/phb";
import UnlockForm from "@/components/turn/UnlockForm";
import TurnPlanner from "@/components/turn/TurnPlanner";

export const metadata = {
  title: "En tu turno",
  robots: { index: false, follow: false },
};

// Private section: the PHB data only leaves the server, as props, after the cookie check.
export default async function TurnPage() {
  await connection(); // always per-request: access is decided at runtime, never at build
  const access = await getTurnAccess();
  if (access === "closed") notFound();
  if (access === "locked") return <UnlockForm />;
  return <TurnPlanner extraSubclasses={await getPhbSubclasses()} />;
}
