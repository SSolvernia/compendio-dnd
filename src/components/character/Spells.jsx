"use client";

import { useMemo, useState } from "react";
import spells from "@/data/spells.json";
import { withSign } from "@/lib/character/calculations";
import { SALVACION_LABEL, nivelLabel } from "@/lib/dnd";
import { Section, Label, HelpTip } from "./ui";
import SpellPicker from "./SpellPicker";
import SpellDetail from "@/components/SpellDetail";

const byId = new Map(spells.map((s) => [s.id, s]));

export default function Spells({ character, derived, srd, setCharacter, update, id }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selected, setSelected] = useState(null); // spell open in the detail modal
  const [units, setUnits] = useState("metrico");
  const caster = derived.caster;
  const speciesSpells = derived.speciesSpells || [];
  const speciesKey = speciesSpells.map((c) => c.id).join(",");

  // Known spells resolved and grouped by level (the species' own are listed apart).
  const byLevel = useMemo(() => {
    const fromSpecies = new Set(speciesKey.split(","));
    const groups = new Map();
    for (const id of character.spells.known) {
      const s = byId.get(id);
      if (!s || fromSpecies.has(id)) continue;
      if (!groups.has(s.nivel)) groups.set(s.nivel, []);
      groups.get(s.nivel).push(s);
    }
    for (const list of groups.values()) list.sort((a, b) => a.nombre.localeCompare(b.nombre));
    return [...groups.entries()].sort((a, b) => a[0] - b[0]);
  }, [character.spells.known, speciesKey]);

  const speciesBlock = speciesSpells.length ? (
    <SpeciesSpells spells={speciesSpells} onSelect={setSelected} />
  ) : null;
  const detail = selected ? (
    <SpellDetail spell={selected} onClose={() => setSelected(null)} unidad={units} setUnidad={setUnits} />
  ) : null;

  if (!caster) {
    return (
      <Section id={id} title="Conjuros" className="scroll-mt-16">
        <p className="text-sm text-parch-dim">
          Esta clase no lanza conjuros de forma innata. (Algunas subclases sí pueden hacerlo.)
        </p>
        {speciesBlock}
        {detail}
      </Section>
    );
  }

  const prepared = new Set(character.spells.prepared);
  const fromSpecies = new Set(speciesSpells.map((c) => c.id));
  const chosenCantrips = character.spells.known.filter(
    (id) => byId.get(id)?.nivel === 0 && !fromSpecies.has(id)
  ).length;

  const removeSpell = (id) =>
    setCharacter((prev) => ({
      ...prev,
      spells: {
        ...prev.spells,
        known: prev.spells.known.filter((x) => x !== id),
        prepared: prev.spells.prepared.filter((x) => x !== id),
      },
    }));
  const togglePrepared = (id) =>
    setCharacter((prev) => {
      const has = prev.spells.prepared.includes(id);
      return {
        ...prev,
        spells: {
          ...prev.spells,
          prepared: has
            ? prev.spells.prepared.filter((x) => x !== id)
            : [...prev.spells.prepared, id],
        },
      };
    });

  return (
    <Section
      id={id}
      title="Conjuros"
      className="scroll-mt-16"
      action={
        <button
          onClick={() => setPickerOpen(true)}
          className="rounded-lg border border-gold/50 bg-gold/10 px-3 py-1.5 text-sm text-gold-soft transition hover:bg-gold/20"
        >
          + Añadir
        </button>
      }
    >
      {/* Estadísticas de lanzamiento: one divided strip, fits a phone */}
      <CasterStats caster={caster} derived={derived} />

      {/* Contadores de la tabla de clase */}
      {caster.knownCantrips != null || caster.maxPrepared != null ? (
        <div className="mt-2 flex flex-wrap gap-2 text-xs text-parch-dim">
          {caster.knownCantrips != null ? (
            <span
              className={`rounded-full border px-2.5 py-1 ${
                chosenCantrips > caster.knownCantrips
                  ? "border-red-400/60 bg-red-400/10 text-red-300"
                  : "border-line bg-ink-2"
              }`}
            >
              Trucos: {chosenCantrips}/{caster.knownCantrips}
            </span>
          ) : null}
          {caster.maxPrepared != null ? (
            <span
              className={`rounded-full border px-2.5 py-1 ${
                prepared.size > caster.maxPrepared
                  ? "border-red-400/60 bg-red-400/10 text-red-300"
                  : "border-line bg-ink-2"
              }`}
            >
              Preparados: {prepared.size}/{caster.maxPrepared}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Espacios de conjuro */}
      <div className="mt-3">
        <Label>Espacios de conjuro</Label>
        {caster.slots.type === "pacto" ? (
          <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm">
            <span className="text-parch">
              Pacto · {caster.slots.count}× espacios de {nivelLabel(caster.slots.slotLevel).toLowerCase()}
            </span>
            <UsageCounter
              className="ml-auto"
              used={character.spells.usedPactSlots}
              max={caster.slots.count}
              onChange={(v) => update(["spells", "usedPactSlots"], v)}
            />
          </div>
        ) : (
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {caster.slots.slots.map((max, i) => {
              if (max <= 0) return null;
              const level = i + 1;
              return (
                <div
                  key={level}
                  className="flex items-center gap-1.5 rounded-lg border border-line bg-ink-2 px-2.5 py-1.5 text-sm"
                >
                  <span className="whitespace-nowrap text-parch-dim">Nv {level}</span>
                  <UsageCounter
                    className="ml-auto"
                    used={character.spells.usedSlots[level] || 0}
                    max={max}
                    onChange={(v) => update(["spells", "usedSlots", level], v)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {speciesBlock}

      {/* Lista de conjuros conocidos */}
      <div className="mt-4">
        <Label>Conocidos ({byLevel.reduce((n, [, list]) => n + list.length, 0)})</Label>
        {byLevel.length === 0 ? (
          <p className="mt-1.5 rounded-lg border border-dashed border-line bg-ink-2/50 py-4 text-center text-sm text-parch-dim">
            Aún no has añadido conjuros. Pulsa «+ Añadir».
          </p>
        ) : (
          <div className="mt-1.5 space-y-2">
            {byLevel.map(([level, list]) => (
              <div key={level}>
                <p className="mb-1 flex items-baseline gap-1.5 text-[0.7rem] text-parch-dim">
                  <span className="font-display font-semibold uppercase tracking-[0.14em] text-gold-dim">
                    {level === 0 ? "Trucos" : nivelLabel(level)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{level === 0 ? "a voluntad" : `${list.filter((x) => prepared.has(x.id)).length} de ${list.length} preparados`}</span>
                </p>
                <ul className="space-y-1">
                  {list.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center gap-2 rounded-lg border border-line bg-ink-2 px-2.5 py-1.5 text-sm"
                    >
                      {level > 0 ? (
                        <button
                          onClick={() => togglePrepared(s.id)}
                          title={prepared.has(s.id) ? "Preparado" : "No preparado"}
                          aria-pressed={prepared.has(s.id)}
                          aria-label={`${s.nombre}: ${prepared.has(s.id) ? "preparado" : "no preparado"}`}
                          className={`-my-1.5 -ml-1 grid h-9 w-9 shrink-0 place-items-center text-base transition sm:m-0 sm:h-auto sm:w-auto ${
                            prepared.has(s.id) ? "text-gold-soft" : "text-parch-dim/50 hover:text-gold-dim"
                          }`}
                        >
                          ★
                        </button>
                      ) : (
                        <span className="text-base text-gold-dim" title="Truco (siempre disponible)">
                          ✦
                        </span>
                      )}
                      <button
                        onClick={() => setSelected(s)}
                        title="Ver detalle del conjuro"
                        className="min-w-0 flex-1 truncate text-left text-parch underline decoration-dotted decoration-gold-dim/40 underline-offset-2 transition hover:text-gold-soft hover:decoration-gold/70"
                      >
                        {s.nombre}
                      </button>
                      <span className="shrink-0 text-xs text-parch-dim">{s.escuela}</span>
                      <button
                        onClick={() => removeSpell(s.id)}
                        aria-label={`Quitar ${s.nombre}`}
                        className="-my-1.5 -mr-1.5 grid h-9 w-9 shrink-0 place-items-center text-parch-dim/60 transition hover:text-red-400 sm:m-0 sm:h-auto sm:w-auto"
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {pickerOpen ? (
        <SpellPicker
          character={character}
          derived={derived}
          srd={srd}
          setCharacter={setCharacter}
          onClose={() => setPickerOpen(false)}
          onViewDetail={setSelected}
        />
      ) : null}

      {detail}
    </Section>
  );
}

// Spells granted by the species and its lineage: always prepared, outside the class
// cantrip and prepared counts. Leveled ones are cast once per long rest without a slot,
// or with a slot of the right level.
function SpeciesSpells({ spells: granted, onSelect }) {
  return (
    <div className="mt-4">
      <Label>De tu especie ({granted.length})</Label>
      <ul className="mt-1.5 space-y-1">
        {granted.map((c) => {
          const s = byId.get(c.id);
          if (!s) return null;
          return (
            <li
              key={c.id}
              className="flex items-center gap-2 rounded-lg border border-gold/30 bg-ink-2 px-2.5 py-1.5 text-sm"
            >
              <span
                className="text-base text-gold-soft"
                title={s.nivel === 0 ? "Truco (siempre disponible)" : "Siempre preparado"}
              >
                {s.nivel === 0 ? "✦" : "★"}
              </span>
              <button
                onClick={() => onSelect(s)}
                title="Ver detalle del conjuro"
                className="min-w-0 flex-1 truncate text-left text-parch underline decoration-dotted decoration-gold-dim/40 underline-offset-2 transition hover:text-gold-soft hover:decoration-gold/70"
              >
                {s.nombre}
              </button>
              <span className="shrink-0 text-xs text-parch-dim">
                {s.nivel === 0 ? "Truco" : `${nivelLabel(s.nivel)} · 1/descanso largo`} · {c.origin}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-xs text-parch-dim/70">
        No cuentan para los trucos ni los conjuros preparados de tu clase. Usan la aptitud mágica que elegiste
        para tu especie.
      </p>
    </div>
  );
}

function UsageCounter({ used: rawUsed, max, onChange, className = "" }) {
  // If the level drops, stored uses can exceed the new max: clamp at render time.
  const used = Math.min(rawUsed, max);
  const remaining = max - used;
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <button
        onClick={() => onChange(Math.max(0, used - 1))}
        className="grid h-6 w-6 place-items-center rounded-md border border-line text-parch-dim transition hover:border-gold/50 hover:text-gold-soft"
        aria-label="Recuperar espacio"
      >
        −
      </button>
      <span className="min-w-[2.5rem] text-center font-mono text-xs text-parch">
        {remaining}/{max}
      </span>
      <button
        onClick={() => onChange(Math.min(max, used + 1))}
        className="grid h-6 w-6 place-items-center rounded-md border border-line text-parch-dim transition hover:border-gold/50 hover:text-gold-soft"
        aria-label="Gastar espacio"
      >
        +
      </button>
    </span>
  );
}

// Casting ability, save DC and spell attack in three narrow cells. Kept local instead
// of StatBox: the long labels ("CD de salvación") overflow three boxes on a phone.
function CasterStats({ caster, derived }) {
  const abilityName = SALVACION_LABEL[caster.ability];
  const mod = withSign(derived.mods[caster.ability]);
  const prof = withSign(derived.prof);
  const cells = [
    {
      label: "Aptitud",
      value: caster.ability,
      sub: abilityName,
      help: `Tu aptitud mágica es ${abilityName}: su modificador (${mod}) alimenta la CD y el ataque de tus conjuros.`,
    },
    {
      label: "CD",
      value: caster.dc,
      sub: "salvación",
      help: `Dificultad que deben superar las salvaciones contra tus conjuros: 8 + competencia (${prof}) + ${abilityName} (${mod}).`,
    },
    {
      label: "Ataque",
      value: withSign(caster.attack),
      sub: "con conjuros",
      help: `Bono de tus tiradas de ataque con conjuros: competencia (${prof}) + ${abilityName} (${mod}).`,
    },
  ];
  return (
    <div className="grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-ink-2 py-2.5 text-center">
      {cells.map((c, i) => (
        <div key={c.label} className="min-w-0 px-1">
          <HelpTip text={c.help} block align={i === 0 ? "start" : "center"}>
            <span className="block truncate font-display text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-gold-dim">
              {c.label}
            </span>
            <span className="block font-display text-2xl leading-tight font-bold text-parch">{c.value}</span>
            <span className="block truncate text-[0.68rem] leading-tight text-parch-dim">{c.sub}</span>
          </HelpTip>
        </div>
      ))}
    </div>
  );
}
