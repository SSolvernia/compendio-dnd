"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api-client";
import { signIn } from "@/lib/auth/account-store";
import { BTN_PRIMARY, CARD, ERROR, INPUT, LABEL } from "./styles";

export default function RegisterForm({ initialCode = "" }) {
  const router = useRouter();
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input = {
      code: String(form.get("code")),
      username: String(form.get("username")).trim(),
      name: String(form.get("name")),
      password: String(form.get("password")),
    };
    if (input.password !== String(form.get("confirm"))) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setPending(true);
    setError(null);
    const result = await apiRequest("/api/register", { method: "POST", body: input });
    if (!result.ok) {
      setError(result.data?.error || "No se pudo completar el registro.");
      setPending(false);
      return;
    }

    const signedIn = await signIn(input.username, input.password);
    router.replace(signedIn.ok ? "/cuenta" : "/entrar");
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} className={`${CARD} space-y-4`}>
      <label className="block">
        <span className={LABEL}>Código de invitación</span>
        <input
          name="code"
          defaultValue={initialCode}
          required
          autoComplete="off"
          spellCheck={false}
          maxLength={32}
          className={`${INPUT} font-mono uppercase tracking-widest`}
        />
      </label>
      <label className="block">
        <span className={LABEL}>Usuario</span>
        <input
          name="username"
          required
          minLength={3}
          maxLength={30}
          pattern="[A-Za-z0-9_.]{3,30}"
          title="De 3 a 30 caracteres: letras, números, «_» o «.»"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          className={INPUT}
        />
        <span className="mt-1 block text-xs text-parch-dim">Con él entrarás. Letras, números, «_» o «.».</span>
      </label>
      <label className="block">
        <span className={LABEL}>Nombre (opcional)</span>
        <input name="name" maxLength={60} autoComplete="nickname" className={INPUT} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={LABEL}>Contraseña</span>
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
      <button type="submit" disabled={pending} className={`${BTN_PRIMARY} w-full`}>
        {pending ? "Creando cuenta…" : "Crear cuenta"}
      </button>
      <p className="text-center text-sm text-parch-dim">
        ¿Ya tienes cuenta?{" "}
        <Link href="/entrar" className="text-gold-dim underline decoration-dotted hover:text-gold-soft">
          Entra
        </Link>
      </p>
    </form>
  );
}
