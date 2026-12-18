"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createCharacter } from "@/lib/character/schema";
import { useAccount } from "@/lib/auth/hooks";
import { saveSheetRequest } from "@/lib/api-client";

// Shape only; the colours come from QUIET or LOUD so two tones never compete.
const SHAPE =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition sm:min-h-0";
const QUIET = "border-line bg-ink-2 text-parch-dim hover:border-gold/50 hover:text-gold-soft disabled:opacity-60";
const LOUD = "border-gold/60 bg-gold/15 font-semibold text-gold-soft hover:bg-gold/25";
const BTN = `${SHAPE} ${QUIET}`;

const TIME_FMT = new Intl.DateTimeFormat("es", { timeStyle: "short" });

// Saves the sheet in the user's account. Without a session it invites to sign in.
function SaveToAccount({ character, sheetId, initialUpdatedAt, initialCharacter }) {
  const account = useAccount();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  // Last saved version: compared by reference to know whether there are unsaved changes.
  const [saved, setSaved] = useState({ character: initialCharacter, updatedAt: initialUpdatedAt, at: null });

  if (account.status === "anon") {
    return (
      <Link href={`/entrar?next=${encodeURIComponent("/personaje")}`} className={BTN}>
        ☁ Entra para guardar
      </Link>
    );
  }
  if (account.status !== "authed") return null;

  const dirty = character !== saved.character;

  const onSave = async () => {
    setPending(true);
    const result = await saveSheetRequest({ id: sheetId, baseUpdatedAt: saved.updatedAt, character });
    setPending(false);
    if (!result.ok) {
      alert(result.data?.error || "No se pudo guardar la ficha.");
      return;
    }
    if (!sheetId) {
      router.replace(`/personaje/${result.data.id}`);
      return;
    }
    setSaved({ character, updatedAt: result.data.updatedAt, at: new Date() });
  };

  // One button whose label carries the state, so becoming dirty adds nothing and the
  // toolbar never reflows: "Guardar cambios" → "Guardando…" → "✓ Guardado 18:04".
  const label = pending
    ? "Guardando…"
    : !sheetId
      ? "☁ Guardar en mi cuenta"
      : dirty
        ? "☁ Guardar cambios"
        : saved.at
          ? `✓ Guardado ${TIME_FMT.format(saved.at)}`
          : "✓ Guardado";

  return (
    <button
      onClick={onSave}
      disabled={pending || (sheetId && !dirty)}
      aria-live="polite"
      className={`${SHAPE} ${!sheetId || dirty || pending ? LOUD : QUIET} ${sheetId ? "col-span-2 sm:col-span-1" : ""} ${
        pending ? "cursor-wait" : "disabled:cursor-default"
      }`}
    >
      {label}
    </button>
  );
}

export default function SheetToolbar({ character, setCharacter, sheetId = null, initialUpdatedAt = null, initialCharacter = null }) {
  const router = useRouter();

  const onNew = () => {
    if (!confirm("¿Vaciar la ficha y empezar de cero?")) return;
    // A saved sheet must not be overwritten by an empty one: start a fresh draft instead.
    if (sheetId) router.push("/personaje");
    else setCharacter(createCharacter());
  };

  return (
    // Phones: save on its own full-width row, the other two sharing the next one.
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center print:hidden">
      <SaveToAccount
        character={character}
        sheetId={sheetId}
        initialUpdatedAt={initialUpdatedAt}
        initialCharacter={initialCharacter}
      />
      {sheetId ? (
        <Link href="/cuenta" className={BTN}>
          ← Mis fichas
        </Link>
      ) : null}
      <button onClick={onNew} className={`${BTN} sm:ml-auto`}>
        ✦ Nueva
      </button>
    </div>
  );
}
