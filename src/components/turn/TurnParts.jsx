"use client";

import { useRef, useState } from "react";
import DetailSheet, { SheetLead, SheetPoints } from "./DetailSheet";

function Badge({ children, tone = "gold" }) {
  const tones = {
    gold: "border-gold/40 bg-gold/10 text-gold-soft",
    dim: "border-line bg-ink-2 text-parch-dim",
    warn: "border-red-400/40 bg-red-400/10 text-red-300",
  };
  return (
    <span className={`inline-block rounded-md border px-1.5 py-0.5 text-[0.68rem] leading-tight ${tones[tone]}`}>
      {children}
    </span>
  );
}

// Row badges stay short enough for one line on a phone; the sheet shows the full text.
const USES_MAX = 42;
const COST_MAX = 36;
const CONDITION_MAX = 30;

// The part of a "uses" text worth showing at a glance: "2 · recuperas…" → "2 usos",
// "1/descanso largo (si eliges…)" → "1/descanso largo". A count that grows with level
// ("2 usos (3 a nivel 6…)") is not reduced to its base number, which would be wrong.
function shortUses(usos) {
  const first = usos.split(" · ")[0];
  const cut = first.indexOf("(");
  const head = (cut < 0 ? first : first.slice(0, cut)).trim();
  if (cut >= 0 && /nivel/i.test(first.slice(cut))) return "Usos según tu nivel";
  if (/^\d+$/.test(head)) return `${head} ${head === "1" ? "uso" : "usos"}`;
  return head.length <= USES_MAX ? head : "Usos limitados";
}

function shortCost(coste) {
  const head = coste.replace(/\s*\(.*$/, "").trim();
  return head.length <= COST_MAX ? `Coste: ${head}` : "Con coste";
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Class, subclass, species and feat entries from the overlay data (already filtered and
// templated by the engine) as compact rows: name and the few facts that decide whether
// you can use it now. Tapping a row opens the full explanation.
// The basic rules are not listed here: see BasicRuleGrid.
export function ActionList({ items, slotLabel }) {
  const [openIndex, setOpenIndex] = useState(null);
  const rows = useRef([]);
  if (!items.length) return null;
  const entry = openIndex == null ? null : items[openIndex] ?? null;
  const step = (i) =>
    items[i] ? { key: i, label: items[i].nombre, name: items[i].nombre, icon: "rasgo" } : null;

  const close = () => {
    // Hand the focus back to the row that opened the sheet.
    rows.current[openIndex]?.focus();
    setOpenIndex(null);
  };

  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((e, i) => {
          const blocked = e.conditionMet === false;
          return (
            <li key={`${e.origin}-${e.nombre}-${i}`}>
              <button
                type="button"
                ref={(el) => {
                  rows.current[i] = el;
                }}
                onClick={() => setOpenIndex(i)}
                aria-haspopup="dialog"
                className={`flex h-full min-h-11 w-full items-center gap-2 rounded-lg border border-line bg-ink-2/70 px-3 py-2 text-left outline-none transition hover:border-gold/50 focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/40 ${
                  blocked ? "opacity-60" : ""
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-sm font-semibold text-parch">{e.nombre}</span>
                  {e.usos || e.coste || e.condicion || e.velocidad ? (
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {e.usos ? <Badge>{shortUses(e.usos)}</Badge> : null}
                      {e.coste ? <Badge tone="dim">{shortCost(e.coste)}</Badge> : null}
                      {e.velocidad ? <Badge>+{e.velocidad} m</Badge> : null}
                      {e.condicion ? (
                        <Badge tone={blocked ? "warn" : "dim"}>
                          {blocked ? "No ahora" : e.condicion.length <= CONDITION_MAX ? e.condicion : "Con condición"}
                        </Badge>
                      ) : null}
                    </span>
                  ) : null}
                </span>
                <span aria-hidden="true" className="shrink-0 text-lg leading-none text-gold-dim">
                  ›
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {entry ? (
        <DetailSheet
          title={entry.nombre}
          eyebrow={`${slotLabel} · ${entry.origin}`}
          icon="rasgo"
          previous={step(openIndex - 1)}
          next={step(openIndex + 1)}
          onGo={setOpenIndex}
          onClose={close}
          resetKey={openIndex}
        >
          <SheetLead>{entry.resumen}</SheetLead>
          <SheetPoints
            items={[
              entry.usos ? { titulo: "Usos", texto: capitalize(entry.usos) } : null,
              entry.coste ? { titulo: "Coste", texto: capitalize(entry.coste) } : null,
              entry.velocidad ? { titulo: "Velocidad", texto: `+${entry.velocidad} m` } : null,
              entry.condicion
                ? {
                    titulo: "Condición",
                    texto:
                      entry.conditionMet === false
                        ? `${capitalize(entry.condicion)}. Ahora mismo tu ficha no la cumple.`
                        : capitalize(entry.condicion),
                    warn: entry.conditionMet === false,
                  }
                : null,
            ].filter(Boolean)}
          />
        </DetailSheet>
      ) : null}
    </>
  );
}

const STAT_LABEL = "block text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-gold-dim";

// Phones: one card per attack, with the two numbers you roll up front and the
// mastery and property text folded away.
function AttackCards({ attacks }) {
  return (
    <ul className="mt-1.5 space-y-2 sm:hidden">
      {attacks.map((a) => (
        <li key={a.id} className="rounded-lg border border-line bg-ink-2/70 px-3 py-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 font-display text-sm font-semibold text-parch">
              {a.nombre}
              {!a.proficient ? (
                <span className="ml-1 font-body text-xs font-normal text-red-300">(sin competencia)</span>
              ) : null}
            </span>
            <span className="shrink-0 text-xs text-parch-dim">{a.range}</span>
          </div>
          <div className="mt-1.5 flex gap-5">
            <div>
              <span className={STAT_LABEL}>Ataque</span>
              <span className="font-display text-xl font-bold leading-tight text-gold-soft">{a.toHit}</span>
            </div>
            <div className="min-w-0">
              <span className={STAT_LABEL}>Daño</span>
              <span className="text-base leading-tight text-parch">
                {a.damage} <span className="text-sm text-parch-dim">{a.damageType}</span>
              </span>
              {a.versatileDamage ? (
                <span className="block text-xs text-parch-dim">A dos manos: {a.versatileDamage}</span>
              ) : null}
            </div>
          </div>
          {a.mastery || a.properties.length ? (
            <details className="mt-1.5">
              <summary className="cursor-pointer py-1 text-xs text-parch-dim">
                {a.mastery ? (
                  <>
                    Maestría: <span className="text-gold-soft">{a.mastery}</span>
                  </>
                ) : (
                  "Propiedades"
                )}
              </summary>
              {a.masteryText ? <p className="mt-1 text-sm leading-snug text-parch-dim">{a.masteryText}</p> : null}
              {a.properties.length ? (
                <p className="mt-1 text-xs leading-snug text-parch-dim/80">{a.properties.join(" · ")}</p>
              ) : null}
            </details>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function AttackTable({ attacks }) {
  return (
    <>
      <AttackCards attacks={attacks} />
      <AttackGrid attacks={attacks} />
    </>
  );
}

// From `sm` up: the full table.
function AttackGrid({ attacks }) {
  return (
    <div className="mt-1.5 hidden overflow-x-auto sm:block">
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

// Consecutive runs of the same level, in the order given (the engine sorts by level).
export function groupByLevel(list, levelOf) {
  const groups = [];
  for (const item of list) {
    const level = levelOf(item) ?? 0;
    const last = groups[groups.length - 1];
    if (last && last.level === level) last.items.push(item);
    else groups.push({ level, items: [item] });
  }
  return groups;
}

export const levelHeading = (level) => (level === 0 ? "Trucos" : `Nivel ${level}`);

// Small heading over each level group: "Trucos · a voluntad", "Nivel 2 · gasta un espacio".
export function LevelHeading({ level, count }) {
  return (
    <p className="mb-1 flex items-baseline gap-1.5 text-[0.7rem] text-parch-dim">
      <span className="font-display font-semibold uppercase tracking-[0.14em] text-gold-dim">{levelHeading(level)}</span>
      <span aria-hidden="true">·</span>
      <span>{level === 0 ? "a voluntad" : `gasta un espacio de nivel ${level}+`}</span>
      {count != null ? <span className="ml-auto text-parch-dim/70">{count}</span> : null}
    </p>
  );
}

export function SpellList({ spells, onSpell }) {
  return (
    <div className="mt-1.5 space-y-2.5">
      {groupByLevel(spells, (s) => s.nivel).map((group) => (
        <div key={group.level}>
          <LevelHeading level={group.level} />
          <ul className="flex flex-wrap gap-1.5">
            {group.items.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => onSpell(s)}
                  className={`rounded-lg border bg-ink-2 px-3 py-2 text-left text-sm text-parch transition hover:border-gold/50 hover:text-gold-soft sm:px-2.5 sm:py-1 ${
                    group.level === 0 ? "border-line" : "border-gold/25"
                  }`}
                >
                  {s.nombre}
                  {s.concentracion || s.ritual ? (
                    <span className="ml-1.5 text-xs text-parch-dim">
                      {[s.concentracion ? "C" : null, s.ritual ? "R" : null].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
