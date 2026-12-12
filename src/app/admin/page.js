import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { getDB } from "@/lib/server/env";
import { listInvites, listMembers } from "@/lib/server/data/admin";
import PageHeader from "@/components/account/PageHeader";
import { DeleteButton, NewInviteForm } from "@/components/account/AdminControls";
import { BTN, CARD } from "@/components/account/styles";

export const dynamic = "force-dynamic";
export const metadata = { title: "Administración", robots: { index: false } };

const DATE_FMT = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" });

function inviteStatus(invite, nowIso) {
  if (invite.used_at) return { label: "Usado", tone: "text-parch-dim" };
  if (invite.expires_at && invite.expires_at <= nowIso) return { label: "Caducado", tone: "text-red-300" };
  return { label: "Disponible", tone: "text-gold-soft" };
}

function SectionTitle({ children }) {
  return (
    <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.18em] text-gold-soft">
      {children}
    </h2>
  );
}

export default async function AdminPage() {
  const admin = await requireAdmin();
  const db = getDB();
  const [invites, members] = await Promise.all([listInvites(db), listMembers(db)]);
  const nowIso = new Date().toISOString();

  return (
    <div className="relative z-10 mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader title="Administración" subtitle="Invitaciones y miembros del Compendio." />
      <div className="mb-6 flex justify-center">
        <Link href="/cuenta" className={BTN}>
          ← Mi cuenta
        </Link>
      </div>

      <div className="space-y-5">
        <section className={CARD}>
          <SectionTitle>Nueva invitación</SectionTitle>
          <NewInviteForm />
          <p className="mt-3 text-xs text-parch-dim">
            Comparte el código o el enlace <code className="text-parch">/registro?codigo=…</code>. Cada código
            sirve para una sola cuenta.
          </p>
        </section>

        <section className={CARD}>
          <SectionTitle>Códigos ({invites.length})</SectionTitle>
          {invites.length ? (
            <ul className="divide-y divide-line">
              {invites.map((inv) => {
                const status = inviteStatus(inv, nowIso);
                return (
                  <li key={inv.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="select-all font-mono text-lg tracking-widest text-parch">{inv.code}</p>
                      <p className="text-xs text-parch-dim">
                        <span className={status.tone}>{status.label}</span>
                        {inv.note ? ` · ${inv.note}` : ""}
                        {inv.used_at ? ` · ${inv.used_by_name ?? "cuenta borrada"}` : ""}
                        {!inv.used_at && inv.expires_at ? ` · caduca ${DATE_FMT.format(new Date(inv.expires_at))}` : ""}
                      </p>
                    </div>
                    {!inv.used_at ? (
                      <DeleteButton
                        path={`/api/admin/invites/${inv.code}`}
                        confirmMessage={`¿Revocar el código ${inv.code}?`}
                      >
                        Revocar
                      </DeleteButton>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-parch-dim">Todavía no has generado códigos.</p>
          )}
        </section>

        <section className={CARD}>
          <SectionTitle>Miembros ({members.length})</SectionTitle>
          <ul className="divide-y divide-line">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-parch">
                    {m.display_username}
                    {m.name && m.name !== m.display_username ? (
                      <span className="text-parch-dim"> · {m.name}</span>
                    ) : null}
                    {m.is_admin ? <span className="ml-2 text-xs text-gold">admin</span> : null}
                  </p>
                  <p className="truncate text-xs text-parch-dim">
                    desde {DATE_FMT.format(new Date(m.created_at))} · {m.sheets}{" "}
                    {m.sheets === 1 ? "ficha" : "fichas"}
                    {m.last_seen ? ` · última actividad ${DATE_FMT.format(new Date(m.last_seen))}` : ""}
                  </p>
                </div>
                {!m.is_admin && m.id !== admin.id ? (
                  <DeleteButton
                    path={`/api/admin/members/${m.id}`}
                    confirmMessage={`¿Eliminar la cuenta ${m.display_username}? Se borrarán también sus fichas y favoritos.`}
                  >
                    Eliminar
                  </DeleteButton>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
