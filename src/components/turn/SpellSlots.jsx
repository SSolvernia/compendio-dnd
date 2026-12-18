"use client";

import { Section } from "@/components/character/ui";

// Spell slots for "Mi turno": one pip per slot, from the class's caster table at
// the character's level. Same fields as the full sheet (spells.usedSlots / usedPactSlots),
// so a slot spent here shows up there once saved.
// Tapping an available pip spends one slot; tapping a spent pip recovers one.
export default function SpellSlots({ caster, spells, update }) {
  const rows = slotRows(caster, spells);
  if (!rows.length) return null;
  const anyUsed = rows.some((r) => r.used > 0);

  const recoverAll = () => {
    if (caster.slots.type === "pacto") update(["spells", "usedPactSlots"], 0);
    else update(["spells", "usedSlots"], { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 });
  };

  return (
    <Section
      id="combate-espacios"
      title="Espacios de conjuro"
      className="scroll-mt-16"
      action={
        <button
          type="button"
          onClick={recoverAll}
          disabled={!anyUsed}
          className="min-h-9 rounded-lg border border-line bg-ink-2 px-3 text-xs text-parch-dim transition hover:border-gold/50 hover:text-gold-soft disabled:cursor-default disabled:opacity-50"
        >
          Recuperar todos
        </button>
      }
    >
      <p className="mb-3 text-xs text-parch-dim">
        Toca un rombo al gastar un espacio. Duran todo el combate: «Nuevo turno» no los recupera,
        {caster.slots.type === "pacto" ? " un descanso corto o largo sí." : " un descanso largo sí."}
      </p>
      <ul className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3">
            <span className="min-w-16 shrink-0 text-sm text-parch-dim">{r.label}</span>
            <span className="flex flex-wrap gap-1.5">
              {Array.from({ length: r.max }, (_, i) => {
                // Available slots first, spent ones after: the row reads like the remaining count.
                const spent = i >= r.max - r.used;
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={spent}
                    aria-label={`${r.label}: espacio ${i + 1} de ${r.max}${spent ? ", gastado" : ", disponible"}`}
                    onClick={() => update(r.path, spent ? r.used - 1 : r.used + 1)}
                    className={`grid h-9 w-9 place-items-center rounded-lg border transition ${
                      spent
                        ? "border-line bg-ink-2 text-parch-dim/40"
                        : "border-gold/60 bg-gold/15 text-gold-soft hover:bg-gold/25"
                    }`}
                  >
                    <span aria-hidden="true" className="text-base leading-none">
                      {spent ? "◇" : "◆"}
                    </span>
                  </button>
                );
              })}
            </span>
            <span className="ml-auto font-mono text-xs text-parch-dim sm:hidden">
              {r.max - r.used}/{r.max}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function slotRows(caster, spells) {
  if (!caster?.slots) return [];
  if (caster.slots.type === "pacto") {
    const { count, slotLevel } = caster.slots;
    if (!count) return [];
    return [
      {
        key: "pacto",
        label: `Pacto · Nv ${slotLevel}`,
        max: count,
        // If the level drops, stored uses can exceed the new max: clamp at render time.
        used: Math.min(spells?.usedPactSlots || 0, count),
        path: ["spells", "usedPactSlots"],
      },
    ];
  }
  return caster.slots.slots
    .map((max, i) => ({
      key: i + 1,
      label: `Nv ${i + 1}`,
      max,
      used: Math.min(spells?.usedSlots?.[i + 1] || 0, max),
      path: ["spells", "usedSlots", i + 1],
    }))
    .filter((r) => r.max > 0);
}

// "Qué puedo hacer": how many slots are left per level, read-only. Marking them is done in
// "Mi turno" (onTrack switches to that tab).
export function SpellSlotSummary({ caster, spells, onTrack }) {
  const rows = slotRows(caster, spells);
  if (!rows.length) return null;
  const left = rows.reduce((n, r) => n + r.max - r.used, 0);
  const total = rows.reduce((n, r) => n + r.max, 0);

  return (
    <section
      aria-label="Espacios de conjuro"
      className="rounded-xl border border-line bg-panel/60 px-4 py-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-gold-soft">
          Espacios de conjuro
        </h2>
        <span className="text-xs text-parch-dim">
          <span className="font-semibold text-parch">{left}</span> de {total} disponibles
        </span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {rows.map((r) => {
          const free = r.max - r.used;
          return (
            <li
              key={r.key}
              className={`flex items-baseline gap-1.5 rounded-lg border px-2.5 py-1 ${
                free ? "border-gold/40 bg-gold/10" : "border-line bg-ink-2 opacity-60"
              }`}
            >
              <span className="font-display text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-gold-dim">
                {r.label}
              </span>
              <span className={`font-display text-base font-bold ${free ? "text-gold-soft" : "text-parch-dim"}`}>
                {free}
              </span>
              <span className="text-xs text-parch-dim">/ {r.max}</span>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onTrack}
        className="mt-2 min-h-9 text-xs text-gold-dim underline decoration-dotted underline-offset-2 transition hover:text-gold-soft"
      >
        Márcalos al gastarlos, al final de «Mi turno» ›
      </button>
    </section>
  );
}
