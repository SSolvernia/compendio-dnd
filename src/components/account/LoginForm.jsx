"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "@/lib/auth/account-store";
import { BTN_PRIMARY, CARD, ERROR, INPUT, LABEL } from "./styles";

export default function LoginForm({ next }) {
  const router = useRouter();
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);

    const result = await signIn(String(form.get("username")).trim(), String(form.get("password")));
    if (!result.ok) {
      setError(
        result.status === 429
          ? "Demasiados intentos. Espera un minuto e inténtalo de nuevo."
          : "Usuario o contraseña incorrectos."
      );
      setPending(false);
      return;
    }
    router.replace(next);
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} className={`${CARD} space-y-4`}>
      <label className="block">
        <span className={LABEL}>Usuario</span>
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={30}
          className={INPUT}
        />
      </label>
      <label className="block">
        <span className={LABEL}>Contraseña</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          className={INPUT}
        />
      </label>
      {error ? <p className={ERROR}>{error}</p> : null}
      <button type="submit" disabled={pending} className={`${BTN_PRIMARY} w-full`}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <p className="text-center text-sm text-parch-dim">
        ¿Tienes un código de invitación?{" "}
        <Link href="/registro" className="text-gold-dim underline decoration-dotted hover:text-gold-soft">
          Crea tu cuenta
        </Link>
      </p>
    </form>
  );
}
