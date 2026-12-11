"use client";

import { nivelCorto } from "@/lib/dnd";

function Badge({ children, tone = "gold" }) {
  const tones = {
    gold: "border-gold/40 bg-gold/10 text-gold-soft",
    dim: "border-line bg-ink-2 text-parch-dim",
    warn: "border-red-400/40 bg-red-400/10 text-red-300",
  };
  return (
    <span className={`inline-block rounded-md border px-1.5 py-0.5 text-[0.68rem] leading-none ${tones[tone]}`}>
      {children}
    </span>
  );
}

// Action entries from the overlay data (already filtered and templated by the engine).
export function ActionList({ items, compact = false }) {
  if (!items.length) return compact ? null : <p className="text-sm text-parch-dim/70">Nada especial.</p>;
  return (
    <ul className={`space-y-2 ${compact ? "mt-2" : ""}`}>
      {items.map((e, i) => (
        <li
          key={`${e.origin}-${e.nombre}-${i}`}
          className={`rounded-lg border border-line bg-ink-2/70 px-3 py-2 ${e.conditionMet === false ? "opacity-60" : ""}`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-display text-sm font-semibold text-parch">{e.nombre}</span>
            {e.usos ? <Badge>{e.usos}</Badge> : null}
            {e.coste ? <Badge>{e.coste}</Badge> : null}
            {e.condicion ? (
              <Badge tone={e.conditionMet === false ? "warn" : "dim"}>
                {e.conditionMet === false ? `No ahora: ${e.condicion}` : e.condicion}
              </Badge>
            ) : null}
            {e.velocidad ? <Badge>+{e.velocidad} m</Badge> : null}
          </div>
          <p className="mt-1 text-sm leading-snug text-parch-dim">{e.resumen}</p>
          {!e.basic ? <p className="mt-1 text-[0.68rem] uppercase tracking-[0.12em] text-gold-dim/80">{e.origin}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export function AttackTable({ attacks }) {
  return (
    <div className="mt-1.5 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-[0.62rem] uppercase tracking-[0.14em] text-gold-dim">
            <th className="py-1 pr-2 font-semibold">Arma</th>
            <th className="py-1 pr-2 font-semibold">Ataque</th>
            <th className="py-1 pr-2 font-semibold">Daño</th>
            <th className="py-1 font-semibold">Alcance</th>
          </tr>
        </thead>
        <tbody>
          {attacks.map((a) => (
            <tr key={a.id} className="border-t border-line/70 align-top">
              <td className="py-1.5 pr-2">
                <span className="text-parch">{a.nombre}</span>
                {!a.proficient ? <span className="ml-1 text-xs text-red-300">(sin competencia)</span> : null}
                {a.mastery ? (
                  <span className="mt-0.5 block text-xs text-parch-dim" title={a.masteryText || ""}>
                    Maestría: <span className="text-gold-soft">{a.mastery}</span>
                    {a.masteryText ? ` — ${a.masteryText}` : ""}
                  </span>
                ) : null}
                {a.properties.length ? (
                  <span className="mt-0.5 block text-xs text-parch-dim/70">{a.properties.join(" · ")}</span>
                ) : null}
              </td>
              <td className="py-1.5 pr-2 font-semibold text-gold-soft">{a.toHit}</td>
              <td className="py-1.5 pr-2 text-parch">
                {a.damage} <span className="text-parch-dim">{a.damageType}</span>
                {a.versatileDamage ? (
                  <span className="block text-xs text-parch-dim">A dos manos: {a.versatileDamage}</span>
                ) : null}
              </td>
              <td className="py-1.5 text-parch-dim">{a.range}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SpellList({ spells, onSpell }) {
  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5">
      {spells.map((s) => (
        <li key={s.id}>
          <button
            onClick={() => onSpell(s)}
            className="rounded-lg border border-line bg-ink-2 px-2.5 py-1 text-left text-sm text-parch transition hover:border-gold/50 hover:text-gold-soft"
          >
            {s.nombre}
            <span className="ml-1.5 text-xs text-parch-dim">
              {nivelCorto(s.nivel)}
              {s.concentracion ? " · C" : ""}
              {s.ritual ? " · R" : ""}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
