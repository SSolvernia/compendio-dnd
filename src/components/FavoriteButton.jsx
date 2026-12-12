"use client";

import { useAccount } from "@/lib/auth/hooks";
import { toggleFavorite } from "@/lib/auth/account-store";

// Star toggle for a spell. Renders nothing unless someone is signed in.
export default function FavoriteButton({ spellId, className = "" }) {
  const account = useAccount();
  if (account.status !== "authed") return null;

  const active = account.favorites.has(spellId);
  return (
    <button
      type="button"
      onClick={() => toggleFavorite(spellId)}
      aria-pressed={active}
      aria-label={active ? "Quitar de favoritos" : "Añadir a favoritos"}
      title={active ? "Quitar de favoritos" : "Añadir a favoritos"}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border text-lg transition disabled:opacity-50 ${
        active
          ? "border-gold/60 bg-gold/15 text-gold"
          : "border-line text-parch-dim hover:border-gold/50 hover:text-gold-soft"
      } ${className}`}
    >
      {active ? "★" : "☆"}
    </button>
  );
}
