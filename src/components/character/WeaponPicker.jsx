"use client";

import { newId } from "@/lib/character/schema";

const GROUPS = [
  ["sencilla", "cuerpo a cuerpo", "Sencillas cuerpo a cuerpo"],
  ["sencilla", "distancia", "Sencillas a distancia"],
  ["marcial", "cuerpo a cuerpo", "Marciales cuerpo a cuerpo"],
  ["marcial", "distancia", "Marciales a distancia"],
];

// Carried weapons (SRD equipo.json). Shared by the character sheet and the turn page.
// weapons: [{ id, slug, bonoMagico }].
export default function WeaponPicker({ weapons = [], catalog = [], onChange, className = "" }) {
  const bySlug = new Map(catalog.map((w) => [w.slug, w]));

  const add = (slug) => {
    if (!slug || !bySlug.has(slug)) return;
    onChange([...weapons, { id: newId(), slug, bonoMagico: 0 }]);
  };
  const edit = (id, field, value) =>
    onChange(weapons.map((w) => (w.id === id ? { ...w, [field]: value } : w)));
  const remove = (id) => onChange(weapons.filter((w) => w.id !== id));

  return (
    <div className={className}>
      <select
        value=""
        onChange={(e) => add(e.target.value)}
        aria-label="Añadir arma"
        className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-base text-parch outline-none focus:border-gold/60 sm:text-sm"
      >
        <option value="">Añadir arma…</option>
        {GROUPS.map(([cat, type, label]) => (
          <optgroup key={label} label={label}>
            {catalog
              .filter((w) => w.categoria === cat && w.tipo === type)
              .map((w) => (
                <option key={w.slug} value={w.slug}>
                  {w.nombre} · {w.daño?.dado} {w.daño?.tipo}
                </option>
              ))}
          </optgroup>
        ))}
      </select>

      {weapons.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {weapons.map((owned) => {
            const w = bySlug.get(owned.slug);
            return (
              <li
                key={owned.id}
                className="flex items-center gap-2 rounded-lg border border-line bg-ink-2 px-2.5 py-1.5 text-sm"
              >
                <span className="min-w-0 flex-1 truncate text-parch">
                  {w?.nombre ?? owned.slug}
                  {w ? (
                    <span className="ml-1.5 text-xs text-parch-dim">
                      {w.daño?.dado} {w.daño?.tipo}
                    </span>
                  ) : null}
                </span>
                <label className="flex items-center gap-1 text-xs text-parch-dim" title="Bonificador mágico">
                  +
                  <input
                    type="number"
                    min={0}
                    max={3}
                    value={owned.bonoMagico ?? 0}
                    onChange={(e) =>
                      edit(owned.id, "bonoMagico", Math.max(0, Math.min(3, Number(e.target.value) || 0)))
                    }
                    className="w-11 rounded border border-line bg-panel px-1 py-1 text-center text-base text-parch outline-none focus:border-gold/60 sm:w-10 sm:py-0.5 sm:text-sm"
                    aria-label="Bonificador mágico"
                  />
                </label>
                <button
                  onClick={() => remove(owned.id)}
                  aria-label="Quitar arma"
                  className="-mr-1.5 grid h-9 w-9 shrink-0 place-items-center text-parch-dim/60 transition hover:text-red-400 sm:mr-0 sm:h-auto sm:w-auto"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
