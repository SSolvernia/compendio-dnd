"use client";

// Admin panel islands: create and revoke invite codes, delete members. Each one
// calls the admin route handlers and refreshes the server-rendered page.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api-client";
import { BTN_DANGER, BTN_PRIMARY, ERROR, INPUT, LABEL } from "./styles";

export function NewInviteForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    setPending(true);
    setError(null);
    const result = await apiRequest("/api/admin/invites", {
      method: "POST",
      body: { note: String(form.get("note") || ""), days: Number(form.get("days")) },
    });
    setPending(false);
    if (!result.ok) {
      setError(result.data?.error || "No se pudo crear el código.");
      return;
    }
    formEl.reset();
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[1fr_160px_auto] sm:items-end">
      <label className="block">
        <span className={LABEL}>Nota (para quién es)</span>
        <input name="note" maxLength={80} placeholder="p. ej. Laura — mesa del jueves" className={INPUT} />
      </label>
      <label className="block">
        <span className={LABEL}>Caduca en</span>
        <select name="days" defaultValue="7" className={INPUT}>
          <option value="1">1 día</option>
          <option value="7">7 días</option>
          <option value="30">30 días</option>
          <option value="0">Nunca</option>
        </select>
      </label>
      <button type="submit" disabled={pending} className={BTN_PRIMARY}>
        {pending ? "Generando…" : "✦ Generar código"}
      </button>
      {error ? <p className={`${ERROR} sm:col-span-3`}>{error}</p> : null}
    </form>
  );
}

// Confirms, calls DELETE on `path` and refreshes the page.
export function DeleteButton({ path, confirmMessage, children }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      disabled={pending}
      onClick={async () => {
        if (!confirm(confirmMessage)) return;
        setPending(true);
        const result = await apiRequest(path, { method: "DELETE" });
        setPending(false);
        if (!result.ok) alert(result.data?.error || "No se pudo completar la acción.");
        router.refresh();
      }}
      className={BTN_DANGER}
    >
      {children}
    </button>
  );
}
