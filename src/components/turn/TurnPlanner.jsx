"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import spells from "@/data/spells.json";
import { SRD } from "@/data/srd";
import { SRD_ACTIONS } from "@/data/srd/acciones";
import { deriveCharacter } from "@/lib/character/derive";
import { deriveTurnActions, TURN_SLOTS } from "@/lib/character/turn";
import { SUBCLASS_LEVEL } from "@/lib/character/constants";
import { setIn } from "@/lib/character/schema";
import { withSign } from "@/lib/character/calculations";
import { saveSheetRequest } from "@/lib/api-client";
import { Section, Label, LevelField, StatBox } from "@/components/character/ui";
import WeaponPicker from "@/components/character/WeaponPicker";
import SpellDetail from "@/components/SpellDetail";
import { emptyTurn, turnStarted } from "@/lib/character/turn-tracker";
import { ActionList, AttackTable, SpellList } from "./TurnParts";
import { BasicRuleGrid } from "./BasicRules";
import TurnTracker from "./TurnTracker";
import { SpellSlotSummary } from "./SpellSlots";

// Shape only; the colours come from QUIET or LOUD so two tones never compete
// (Tailwind does not let the later class win when both set the same property).
const SHAPE =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition sm:min-h-0";
const QUIET = "border-line bg-ink-2 text-parch-dim hover:border-gold/50 hover:text-gold-soft disabled:opacity-60";
const LOUD = "border-gold/60 bg-gold/15 font-semibold text-gold-soft hover:bg-gold/25";
const BTN = `${SHAPE} ${QUIET}`;

// `text-base` on phones: iOS zooms the page when a focused control is under 16px.
const SELECT =
  "rounded-lg border border-line bg-ink-2 px-3 py-2 text-base text-parch outline-none focus:border-gold/60 sm:text-sm";

// sheets: the user's saved sheets (summary). sheet: the selected one, or null.
// extraSubclasses: non-SRD subclasses, received as props from the signed-in server page.
export default function TurnPlanner({ sheets = [], sheet = null, extraSubclasses = [] }) {
  const router = useRouter();
  const [character, setCharacter] = useState(() => sheet?.character ?? null);
  const [saved, setSaved] = useState({ character: sheet?.character ?? null, updatedAt: sheet?.updatedAt ?? null });
  const [pending, setPending] = useState(false);
  const [selectedSpell, setSelectedSpell] = useState(null);
  const [units, setUnits] = useState("metrico");
  // Level, subclass and weapon editors: folded until asked for.
  const [editing, setEditing] = useState(false);
  // "opciones": what you can do; "turno": what you've already done this turn.
  // The turn record lives here, not in the sheet, so switching tabs keeps it and it
  // never marks the sheet as unsaved.
  const [view, setView] = useState("opciones");
  const [turnState, setTurnState] = useState(emptyTurn);

  const update = (path, value) => setCharacter((c) => setIn(c, path, value));
  const dirty = character !== saved.character;

  const derived = useMemo(() => (character ? deriveCharacter(character, SRD) : null), [character]);
  const turn = useMemo(
    () =>
      character
        ? deriveTurnActions(character, derived, {
            srd: SRD,
            actions: SRD_ACTIONS,
            spells,
            extraSubclasses,
          })
        : null,
    [character, derived, extraSubclasses]
  );

  const onSelect = (e) => {
    if (dirty && !confirm("Hay cambios sin guardar en esta ficha. ¿Cambiar de ficha igualmente?")) return;
    router.push(e.target.value ? `/combate?ficha=${e.target.value}` : "/combate");
  };

  const onSave = async () => {
    setPending(true);
    const result = await saveSheetRequest({ id: sheet.id, baseUpdatedAt: saved.updatedAt, character });
    setPending(false);
    if (!result.ok) {
      alert(result.data?.error || "No se pudo guardar la ficha.");
      return;
    }
    setSaved({ character, updatedAt: result.data.updatedAt });
  };

  const id = character?.identity;
  const charClass = id ? SRD.classes[id.classSlug] || null : null;
  const species = id ? SRD.species[id.speciesSlug] || null : null;
  const summary = character
    ? [
        charClass ? `${charClass.nombre} ${derived.level}` : "Sin clase",
        turn.subclass?.nombre,
        species ? `${species.nombre}${derived.lineage ? ` (${derived.lineage.nombre})` : ""}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <div className="relative z-10 mx-auto max-w-screen-2xl px-4 pt-5 pb-10 sm:px-6 sm:pt-8">
      {/* Compact app header: who you're playing on the left, the tools on the right */}
      <header className="flex flex-col gap-4 border-b border-line/70 pb-4 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-display text-[0.68rem] uppercase tracking-[0.3em] text-gold-dim">
            <span className="text-gold">⚔</span> Combate · tu turno
          </p>
          <h1 className="mt-1 truncate font-display text-2xl font-bold tracking-wide text-parch sm:text-3xl">
            {character ? id.name || "Personaje sin nombre" : "Combate"}
          </h1>
          <p className="mt-0.5 truncate text-parch-dim">
            {summary ?? "Movimiento, acción, acción adicional y reacción de tu personaje, con tus números ya calculados."}
          </p>
        </div>

        {sheets.length ? (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:shrink-0 lg:justify-end">
            <label className="col-span-2 flex min-w-0 items-center gap-2 sm:col-span-1">
              <span className="sr-only">Personaje</span>
              <select value={sheet?.id ?? ""} onChange={onSelect} className={`${SELECT} w-full min-w-0 sm:w-56`}>
                {sheet ? null : <option value="">Elige una ficha…</option>}
                {sheets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            {sheet ? (
              <>
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  aria-expanded={editing}
                  aria-controls="combate-ajustes"
                  className={`${SHAPE} ${editing ? "border-gold/50 bg-ink-2 text-gold-soft" : QUIET}`}
                >
                  {editing ? "Cerrar ajustes" : "Ajustes rápidos"}
                </button>
                <Link href={`/personaje/${sheet.id}`} className={BTN}>
                  Ficha completa
                </Link>
                <button
                  onClick={onSave}
                  disabled={pending || !dirty}
                  className={`${SHAPE} ${dirty || pending ? LOUD : QUIET} col-span-2 sm:col-span-1 ${
                    pending ? "cursor-wait" : "disabled:cursor-default"
                  }`}
                >
                  {pending ? "Guardando…" : dirty ? "☁ Guardar cambios" : "✓ Guardado"}
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </header>

      {character ? (
        // Stays mounted so it folds away as smoothly as it opens; `inert` keeps the
        // closed fields out of the tab order.
        <div data-open={editing ? "" : undefined} inert={!editing} className="fold">
          <div>
            <QuickSettings character={character} derived={derived} update={update} extraSubclasses={extraSubclasses} />
          </div>
        </div>
      ) : null}

      {!character ? (
        <Section className="mt-5">
          <p className="text-sm leading-relaxed text-parch-dim">
            {sheets.length ? (
              "Elige una de tus fichas guardadas para ver qué puedes hacer en tu turno."
            ) : (
              <>
                Aún no tienes fichas guardadas. Crea tu personaje en la{" "}
                <Link href="/personaje" className="text-gold-soft underline decoration-dotted underline-offset-2">
                  ficha
                </Link>{" "}
                y pulsa <span className="text-parch">☁ Guardar en mi cuenta</span>.
              </>
            )}
          </p>
        </Section>
      ) : (
        <>
          <ViewTabs view={view} onChange={setView} started={turnStarted(turnState)} />
          {/* Keyed by tab so the new panel fades in when switching. */}
          <div
            key={view}
            id={`combate-panel-${view}`}
            role="tabpanel"
            aria-labelledby={`combate-tab-${view}`}
            className="step-in"
          >
            {view === "turno" ? (
              <TurnTracker
                turn={turn}
                state={turnState}
                setState={setTurnState}
                caster={derived.caster}
                spells={character.spells}
                update={update}
              />
            ) : (
              <TurnBody
                derived={derived}
                turn={turn}
                onSpell={setSelectedSpell}
                spellState={character.spells}
                onTrackSlots={() => {
                  setView("turno");
                  // The click's render is committed by the next frame: then jump to the slots.
                  requestAnimationFrame(() => document.getElementById("combate-espacios")?.scrollIntoView());
                }}
              />
            )}
          </div>
        </>
      )}

      {selectedSpell ? (
        <SpellDetail
          spell={selectedSpell}
          onClose={() => setSelectedSpell(null)}
          unidad={units}
          setUnidad={setUnits}
        />
      ) : null}
    </div>
  );
}

const VIEWS = [
  { key: "opciones", label: "Qué puedo hacer" },
  { key: "turno", label: "Mi turno" },
];

function ViewTabs({ view, onChange, started }) {
  return (
    <div role="tablist" aria-label="Vista de combate" className="relative mt-5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-ink-2 p-1 sm:inline-grid sm:w-96">
      {/* Highlight that slides under the active tab: one cell wide, one cell plus the gap per step. */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.375rem)] rounded-lg bg-gold/15 ring-1 ring-gold/50 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          view === VIEWS[1].key ? "translate-x-[calc(100%+0.25rem)]" : ""
        }`}
      />
      {VIEWS.map((v) => {
        const active = v.key === view;
        return (
          <button
            key={v.key}
            id={`combate-tab-${v.key}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={active ? `combate-panel-${v.key}` : undefined}
            onClick={() => onChange(v.key)}
            className={`relative min-h-11 rounded-lg px-3 font-display text-sm font-semibold tracking-wide transition sm:min-h-9 ${
              active ? "text-gold-soft" : "text-parch-dim hover:text-parch"
            }`}
          >
            {v.label}
            {/* A turn in progress, seen from the other tab */}
            {v.key === "turno" && started && !active ? (
              <>
                <span className="sr-only"> (en curso)</span>
                <span aria-hidden="true" className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-gold" />
              </>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

// Level, subclass and weapons: what changes between sessions, folded away by default
// so the turn itself comes first. Changes stay local until "Guardar cambios".
function QuickSettings({ character, derived, update, extraSubclasses }) {
  const id = character.identity;
  const charClass = SRD.classes[id.classSlug] || null;
  const subclassOptions = [
    ...(charClass?.subclases || []).map((s) => ({ value: s.slug, label: s.nombre, group: "SRD" })),
    ...extraSubclasses
      .filter((s) => s.claseSlug === id.classSlug)
      .map((s) => ({ value: s.slug, label: s.nombre, group: s.fuente || "Manual del jugador 2024" })),
  ];
  const groups = [...new Set(subclassOptions.map((o) => o.group))];
  const knownSubclass = subclassOptions.some((o) => o.value === id.subclassSlug);

  return (
    <Section id="combate-ajustes" title="Ajustes rápidos" className="mt-4">
      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 md:grid-cols-[120px_minmax(0,1fr)_minmax(0,1.4fr)]">
        <LevelField value={id.level} onChange={(v) => update(["identity", "level"], v)} />
        <label className="block">
          <Label className="mb-1 block">Subclase</Label>
          {charClass && derived.level >= SUBCLASS_LEVEL ? (
            <select
              value={knownSubclass ? id.subclassSlug : ""}
              onChange={(e) => update(["identity", "subclassSlug"], e.target.value)}
              className={`${SELECT} w-full`}
            >
              <option value="">Elige subclase</option>
              {groups.map((group) => (
                <optgroup key={group} label={group}>
                  {subclassOptions
                    .filter((o) => o.group === group)
                    .map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          ) : (
            <div className="rounded-lg border border-dashed border-line bg-ink-2/50 px-3 py-2 text-sm text-parch-dim/70">
              {charClass ? `Se desbloquea a nivel ${SUBCLASS_LEVEL}` : "Elige clase en la ficha"}
            </div>
          )}
        </label>
        <div className="col-span-2 md:col-span-1">
          <Label className="mb-1 block">Armas</Label>
          <WeaponPicker
            weapons={character.equipment.weapons}
            catalog={SRD.equipment.armas}
            onChange={(list) => update(["equipment", "weapons"], list)}
          />
        </div>
      </div>
    </Section>
  );
}

function TurnBody({ derived, turn, onSpell, spellState, onTrackSlots }) {
  return (
    <div className="mt-5 space-y-5">
      {/* Quick numbers: one tight strip on phones, boxes from `sm` up */}
      <dl className="grid grid-cols-4 divide-x divide-line rounded-xl border border-line bg-ink-2 py-2.5 text-center sm:hidden">
        {[
          ["Velocidad", `${turn.speed.total} m`, `Corriendo ${turn.speed.dash} m`],
          ["Ataques", turn.attacksPerAction, "por acción"],
          ["CA", derived.ac, null],
          [
            "Conjuros",
            turn.caster ? `CD ${turn.caster.dc}` : "—",
            turn.caster ? `Ataque ${withSign(turn.caster.attack)}` : null,
          ],
        ].map(([label, value, sub]) => (
          <div key={label} className="min-w-0 px-1">
            <dt className="font-display text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-gold-dim">
              {label}
            </dt>
            <dd>
              <span className="block font-display text-lg leading-tight font-bold text-parch">{value}</span>
              {sub ? <span className="block truncate text-[0.68rem] leading-tight text-parch-dim">{sub}</span> : null}
            </dd>
          </div>
        ))}
      </dl>
      <div className="hidden gap-3 sm:grid sm:grid-cols-4">
        <StatBox
          label="Velocidad"
          value={`${turn.speed.total} m`}
          sub={`Corriendo: ${turn.speed.dash} m`}
        />
        <StatBox label="Ataques" value={turn.attacksPerAction} sub="por acción de Atacar" />
        <StatBox label="CA" value={derived.ac} />
        <StatBox
          label="Conjuros"
          value={turn.caster ? `CD ${turn.caster.dc}` : "—"}
          sub={turn.caster ? `Ataque ${withSign(turn.caster.attack)}` : "Sin lanzamiento"}
        />
      </div>

      <SpellSlotSummary caster={derived.caster} spells={spellState} onTrack={onTrackSlots} />

      {/* Jump buttons, pinned while scrolling the one-column layout */}
      <nav
        aria-label="Partes del turno"
        className="sticky top-[var(--nav-h)] z-30 -mx-4 border-y border-line/70 bg-ink/90 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 xl:hidden"
      >
        <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {TURN_SLOTS.map((slot) => (
            <li key={slot.key} className="shrink-0 grow">
              {/* A button, not a #hash link: no history entry per tap, no router navigation. */}
              <button
                type="button"
                onClick={() => document.getElementById(`turno-${slot.key}`)?.scrollIntoView()}
                className="flex min-h-9 w-full items-center justify-center rounded-full border border-line bg-ink-2 px-1.5 text-[0.82rem] whitespace-nowrap text-parch-dim transition hover:border-gold/50 hover:text-gold-soft"
              >
                {slot.short}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Turn slots */}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {TURN_SLOTS.map((slot) => {
          const own = turn.groups[slot.key].filter((e) => !e.basic);
          const basics = turn.groups[slot.key].filter((e) => e.basic);
          const slotSpells = turn.spells[slot.key] || [];
          const empty = !own.length && !basics.length && !slotSpells.length && slot.key !== "accion";
          // Something sits above the basic rules, so they get a divider.
          const divided = own.length || slotSpells.length || slot.key === "accion" || slot.key === "movimiento";
          return (
            <Section
              key={slot.key}
              id={`turno-${slot.key}`}
              title={slot.label}
              className={`scroll-mt-16 ${slot.key === "accion" ? "xl:row-span-2" : ""}`}
            >
              {slot.key === "movimiento" ? (
                <p className="mb-3 text-sm text-parch">
                  Hasta <span className="font-semibold text-gold-soft">{turn.speed.total} m</span> este turno
                  {turn.speed.total !== turn.speed.base ? (
                    <span className="text-parch-dim"> (base {turn.speed.base} m)</span>
                  ) : null}
                  .
                </p>
              ) : null}

              {slot.key === "accion" ? (
                <div className="mb-4">
                  <Label>
                    Atacar · {turn.attacksPerAction} {turn.attacksPerAction === 1 ? "ataque" : "ataques"}
                  </Label>
                  <AttackTable attacks={turn.attacks} />
                  {turn.attackOptions.length ? (
                    <div className="mt-3">
                      <Label>En lugar de un ataque o al atacar</Label>
                      <ActionList items={turn.attackOptions} slotLabel="Al atacar" />
                    </div>
                  ) : null}
                </div>
              ) : null}

              <ActionList items={own} slotLabel={slot.label} />
              {empty ? <p className="text-sm text-parch-dim/70">Nada especial.</p> : null}

              {slotSpells.length ? (
                <div className="mt-3">
                  <Label>Conjuros</Label>
                  <SpellList spells={slotSpells} onSpell={onSpell} />
                </div>
              ) : null}

              {basics.length ? (
                <div className={divided ? "mt-4 border-t border-line/70 pt-3" : ""}>
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <Label>Reglas básicas</Label>
                    <span className="text-xs text-parch-dim/70">Toca un icono para ver qué hace</span>
                  </div>
                  <BasicRuleGrid
                    items={basics}
                    slotLabel={slot.label}
                    turn={turn}
                    derived={derived}
                  />
                </div>
              ) : null}
            </Section>
          );
        })}

        {turn.spells.otros.length ? (
          <Section title="Fuera del turno">
            <p className="mb-2 text-xs text-parch-dim">Conjuros con tiempo de lanzamiento mayor que una acción.</p>
            <SpellList spells={turn.spells.otros} onSpell={onSpell} />
          </Section>
        ) : null}
      </div>
    </div>
  );
}
