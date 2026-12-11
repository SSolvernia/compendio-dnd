"use client";

import { useActionState } from "react";
import { unlockTurn } from "@/app/turno/actions";

export default function UnlockForm() {
  const [state, action, pending] = useActionState(unlockTurn, null);

  return (
    <div className="relative z-10 mx-auto max-w-sm px-4 py-16">
      <h1 className="text-center font-display text-3xl font-bold text-gold-soft">En tu turno</h1>
      <p className="mt-2 text-center text-sm text-parch-dim">Sección privada. Introduce la contraseña.</p>
      <form action={action} className="mt-6 space-y-3">
        <input
          type="password"
          name="password"
          required
          autoFocus
          autoComplete="current-password"
          placeholder="Contraseña"
          className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-parch placeholder:text-parch-dim/60 outline-none focus:border-gold/60 focus:ring-1 focus:ring-gold/40"
        />
        {state?.error ? <p className="text-sm text-red-400">{state.error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg border border-gold/50 bg-gold/15 px-3 py-2 font-display tracking-wide text-gold-soft transition hover:bg-gold/25 disabled:opacity-50"
        >
          {pending ? "Comprobando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
