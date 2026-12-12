"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createCharacter } from "@/lib/character/schema";
import { useAccount } from "@/lib/auth/hooks";
import { saveSheetRequest } from "@/lib/api-client";

const BTN =
  "inline-flex items-center gap-1.5 rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-parch-dim transition hover:border-gold/50 hover:text-gold-soft disabled:cursor-wait disabled:opacity-60";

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

  return (
    <span className="inline-flex items-center gap-2">
      <button onClick={onSave} disabled={pending || (sheetId && !dirty)} className={`${BTN} border-gold/40 text-gold-soft`}>
        {pending ? "Guardando…" : sheetId ? "☁ Guardar cambios" : "☁ Guardar en mi cuenta"}
      </button>
      {sheetId && dirty && !pending ? <span className="text-xs text-gold-dim">Cambios sin guardar</span> : null}
      {sheetId && !dirty && saved.at ? (
        <span className="text-xs text-parch-dim">Guardado {TIME_FMT.format(saved.at)}</span>
      ) : null}
    </span>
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
    <div className="flex flex-wrap items-center gap-2 print:hidden">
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
      <button onClick={onNew} className={`${BTN} ml-auto`}>
        ✦ Nueva
      </button>
    </div>
  );
}
