import { notFound } from "next/navigation";
import CharacterSheet from "@/components/character/CharacterSheet";
import { requireUser } from "@/lib/server/auth";
import { getDB } from "@/lib/server/env";
import { getSheet, isSheetId } from "@/lib/server/data/sheets";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ficha de personaje", robots: { index: false } };

export default async function SavedSheetPage({ params }) {
  const { id } = await params;
  if (!isSheetId(id)) notFound();

  const user = await requireUser(`/personaje/${id}`);
  // Only returns the sheet if it belongs to the signed-in user.
  const sheet = await getSheet(getDB(), user.id, id);
  if (!sheet) notFound();

  return (
    <CharacterSheet
      key={`${sheet.id}:${sheet.updatedAt}`}
      sheetId={sheet.id}
      initialUpdatedAt={sheet.updatedAt}
      initialCharacter={sheet.character}
    />
  );
}
