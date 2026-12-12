import Link from "next/link";
import spells from "@/data/spells.json";
import { SRD } from "@/data/srd";
import { requireUser } from "@/lib/server/auth";
import { getDB } from "@/lib/server/env";
import { listSheets } from "@/lib/server/data/sheets";
import { listFavorites } from "@/lib/server/data/favorites";
import PageHeader from "@/components/account/PageHeader";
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

  return (
    <div className="relative z-10 mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader title="Mi cuenta" subtitle={`Sesión iniciada como ${user.displayUsername}.`} />

      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        <Link href="/turno" className={BTN}>
          ⚔ En tu turno
        </Link>
        {user.isAdmin ? (
          <Link href="/admin" className={BTN}>
            ⚙ Administración
          </Link>
        ) : null}
        <SignOutButton />
      </div>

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
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                    <Link href={`/personaje/${s.id}`} className="group min-w-0">
                      <span className="block truncate font-display text-lg text-parch transition group-hover:text-gold-soft">
                        {s.name}
                      </span>
                      <span className="block truncate text-xs text-parch-dim">
                        {className ? `${className} · nivel ${s.level}` : "Sin clase"}
                        {" · "}actualizada {DATE_FMT.format(new Date(s.updatedAt))} UTC
                      </span>
                    </Link>
                    <span className="flex shrink-0 items-center gap-2">
                      <Link href={`/turno?ficha=${s.id}`} className={BTN} title="Ver qué puedes hacer en tu turno">
                        ⚔ Turno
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
          <SectionTitle>Conjuros favoritos</SectionTitle>
          <FavoriteSpellList initial={favoriteSpells} />
        </section>

        <section className={CARD}>
          <SectionTitle>Seguridad</SectionTitle>
          <ChangePasswordForm />
        </section>
      </div>
    </div>
  );
}
