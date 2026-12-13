import Link from "next/link";
import spells from "@/data/spells.json";
import { SRD } from "@/data/srd";
import { requireUser } from "@/lib/server/auth";
import { getDB } from "@/lib/server/env";
import { listSheets } from "@/lib/server/data/sheets";
import { listFavorites } from "@/lib/server/data/favorites";
import {
  ChangePasswordForm,
  DeleteSheetButton,
  FavoriteSpellList,
  SignOutButton,
} from "@/components/account/AccountActions";
import { BTN, BTN_PRIMARY, CARD } from "@/components/account/styles";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mi cuenta", robots: { index: false } };

const SPELLS_BY_ID = new Map(spells.map((s) => [s.id, s]));
const DATE_FMT = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

function SectionTitle({ children, action }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-gold-soft">
        {children}
      </h2>
      {action}
    </div>
  );
}

export default async function AccountPage() {
  const user = await requireUser("/cuenta");
  const db = getDB();
  const [sheets, favoriteIds] = await Promise.all([listSheets(db, user.id), listFavorites(db, user.id)]);

  const favoriteSpells = favoriteIds
    .map((id) => SPELLS_BY_ID.get(id))
    .filter(Boolean)
    .map(({ id, nombre, nivel, escuela }) => ({ id, nombre, nivel, escuela }));

  const initial = (user.displayUsername || "?").slice(0, 1).toUpperCase();

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 pt-6 pb-12 sm:px-6 sm:pt-10">
      {/* Profile header: who, and the account-level actions */}
      <header className="flex flex-col gap-4 border-b border-line/70 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-gold/50 bg-gradient-to-b from-gold/25 to-gold/5 font-display text-2xl font-semibold text-gold-soft"
          >
            {initial}
          </span>
          <div className="min-w-0">
            <p className="font-display text-[0.68rem] uppercase tracking-[0.3em] text-gold-dim">Mi cuenta</p>
            <h1 className="truncate font-display text-2xl font-bold tracking-wide text-parch sm:text-3xl">
              {user.displayUsername}
            </h1>
            <p className="text-sm text-parch-dim">
              {sheets.length} {sheets.length === 1 ? "ficha guardada" : "fichas guardadas"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user.isAdmin ? (
            <Link href="/admin" className={BTN}>
              ⚙ Administración
            </Link>
          ) : null}
          <SignOutButton />
        </div>
      </header>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <section className={CARD}>
            <SectionTitle
              action={
                <Link href="/personaje" className={BTN_PRIMARY}>
                  ✦ Nueva ficha
                </Link>
              }
            >
              Mis fichas
            </SectionTitle>
            {sheets.length ? (
              <ul className="divide-y divide-line">
                {sheets.map((s) => {
                  const className = SRD.classes[s.classSlug]?.nombre;
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
                      <Link href={`/personaje/${s.id}`} className="group min-w-0 flex-1 basis-56">
                        <span className="block truncate font-display text-lg text-parch transition group-hover:text-gold-soft">
                          {s.name}
                        </span>
                        <span className="block truncate text-xs text-parch-dim">
                          {className ? `${className} · nivel ${s.level}` : "Sin clase"}
                          {" · "}actualizada {DATE_FMT.format(new Date(s.updatedAt))} UTC
                        </span>
                      </Link>
                      <span className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/combate?ficha=${s.id}`}
                          className={BTN}
                          title="Qué puede hacer este personaje en su turno"
                        >
                          ⚔ Combate
                        </Link>
                        <Link href={`/personaje/${s.id}`} className={BTN}>
                          Editar
                        </Link>
                        <DeleteSheetButton id={s.id} name={s.name} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-parch-dim">
                Aún no has guardado fichas. Crea una en la Ficha y pulsa «Guardar en mi cuenta».
              </p>
            )}
          </section>

          <section className={CARD}>
            <SectionTitle>Seguridad</SectionTitle>
            <ChangePasswordForm />
          </section>
        </div>

        <section
          className={`${CARD} lg:sticky lg:top-[calc(var(--nav-h)+1.5rem)] lg:max-h-[calc(100vh-var(--nav-h)-3rem)] lg:overflow-y-auto`}
        >
          <SectionTitle>Conjuros favoritos</SectionTitle>
          <FavoriteSpellList initial={favoriteSpells} />
        </section>
      </div>
    </div>
  );
}
