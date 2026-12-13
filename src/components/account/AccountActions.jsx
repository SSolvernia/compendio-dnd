"use client";

// Small client islands for the account page: sign out, change password, delete a
// saved sheet and the live favorites list. All logic runs in event handlers.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount } from "@/lib/auth/hooks";
import { changePassword, signOut, toggleFavorite } from "@/lib/auth/account-store";
import { apiRequest } from "@/lib/api-client";
import { BTN, BTN_DANGER, BTN_PRIMARY, ERROR, INPUT, LABEL } from "./styles";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await signOut();
        router.replace("/");
        router.refresh();
      }}
      className={BTN}
    >
      {pending ? "Saliendo…" : "Cerrar sesión"}
    </button>
  );
}

export function ChangePasswordForm() {
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const password = String(form.get("password"));
    setMessage(null);
    setError(null);
    if (password !== String(form.get("confirm"))) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setPending(true);
    const result = await changePassword(String(form.get("current")), password);
    setPending(false);
    if (!result.ok) {
      setError(
        result.status === 429
          ? "Demasiados intentos. Espera un minuto."
          : result.status === 400 || result.status === 401
            ? "La contraseña actual no es correcta o la nueva no es válida."
            : "No se pudo cambiar la contraseña."
      );
      return;
    }
    formEl.reset();
    setMessage("Contraseña actualizada. Se cerraron tus otras sesiones.");
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block sm:max-w-[50%] sm:pr-1.5">
        <span className={LABEL}>Contraseña actual</span>
        <input
          name="current"
          type="password"
          maxLength={128}
          autoComplete="current-password"
          required
          className={INPUT}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={LABEL}>Nueva contraseña</span>
          <input
            name="password"
            type="password"
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            required
            className={INPUT}
          />
        </label>
        <label className="block">
          <span className={LABEL}>Repetir</span>
          <input
            name="confirm"
            type="password"
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            required
            className={INPUT}
          />
        </label>
      </div>
      {error ? <p className={ERROR}>{error}</p> : null}
      {message ? <p className="text-sm text-gold-soft">{message}</p> : null}
      <button type="submit" disabled={pending} className={BTN_PRIMARY}>
        {pending ? "Guardando…" : "Cambiar contraseña"}
      </button>
    </form>
  );
}

export function DeleteSheetButton({ id, name }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      disabled={pending}
      onClick={async () => {
        if (!confirm(`¿Borrar la ficha «${name}»? No se puede deshacer.`)) return;
        setPending(true);
        const result = await apiRequest(`/api/sheets/${id}`, { method: "DELETE" });
        setPending(false);
        if (!result.ok) alert(result.data?.error || "No se pudo borrar la ficha.");
        else router.refresh();
      }}
      className={BTN_DANGER}
    >
      Borrar
    </button>
  );
}

// `initial` comes from the server; once the client store loads it becomes the source
// of truth, so un-starring a spell removes it here immediately.
export function FavoriteSpellList({ initial }) {
  const account = useAccount();
  const visible = account.status === "authed" ? initial.filter((s) => account.favorites.has(s.id)) : initial;

  if (visible.length === 0) {
    return (
      <p className="text-sm text-parch-dim">
        Aún no tienes favoritos. Márcalos con ★ en el{" "}
        <Link href="/grimorio" className="text-gold-dim underline decoration-dotted hover:text-gold-soft">
          Grimorio
        </Link>
        .
      </p>
    );
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
      {visible.map((s) => (
        <li
          key={s.id}
          className="flex items-center justify-between gap-2 rounded-lg border border-line bg-ink-2/60 px-3 py-2"
        >
          <span className="min-w-0">
            <span className="block truncate font-display text-parch">{s.nombre}</span>
            <span className="block truncate text-xs text-parch-dim">
              {s.nivel === 0 ? "Truco" : `Nivel ${s.nivel}`} · {s.escuela}
            </span>
          </span>
          <button
            onClick={() => toggleFavorite(s.id)}
            title="Quitar de favoritos"
            aria-label={`Quitar ${s.nombre} de favoritos`}
            className="shrink-0 rounded-md px-2 py-1 text-lg text-gold transition hover:text-parch-dim"
          >
            ★
          </button>
        </li>
      ))}
    </ul>
  );
}
