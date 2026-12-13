"use client";

// Home shortcut to /combate, only for a signed-in account (the page is private).
// Client-side so the home page itself stays static and cacheable.

import Link from "next/link";
import { useAccount } from "@/lib/auth/hooks";

export default function HomeCombatCard() {
  const account = useAccount();
  if (account.status !== "authed") return null;

  return (
    <Link
      href="/combate"
      className="surgir group mt-5 flex flex-col gap-4 rounded-2xl border border-gold/30 bg-gradient-to-r from-gold/10 via-panel/60 to-panel/60 p-6 transition duration-200 hover:-translate-y-0.5 hover:border-gold/60 sm:flex-row sm:items-center sm:gap-6 sm:p-7"
    >
      <span className="font-display text-4xl text-gold transition group-hover:scale-110">⚔</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display text-2xl font-semibold text-parch transition group-hover:text-gold-soft">
            Combate
          </span>
          <span className="rounded-full border border-line bg-ink-2 px-2.5 py-0.5 text-xs text-parch-dim">
            Con tu cuenta
          </span>
        </span>
        <span className="mt-1 block text-parch-dim">
          Elige uno de tus personajes y mira qué puede hacer en su turno: movimiento, acción, acción
          adicional y reacción, con ataques y conjuros ya calculados.
        </span>
      </span>
      <span className="inline-flex items-center gap-1.5 text-sm text-gold-dim transition group-hover:gap-2.5 group-hover:text-gold-soft">
        Abrir
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}
