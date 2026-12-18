"use client";

import { useMemo, useState } from "react";
import {
  blockReason,
  emptyTurn,
  movementCap,
  moveBy,
  setAttacks,
  surgeActive,
  toggleFree,
  togglePick,
  trackerOptions,
  turnStarted,
} from "@/lib/character/turn-tracker";
import { Section, Label } from "@/components/character/ui";
import RuleIcon from "./RuleIcon";
import SpellSlots from "./SpellSlots";
import { groupByLevel, LevelHeading } from "./TurnParts";

// Metres with a decimal comma ("4,5").
const metres = (n) => String(Math.round(n * 100) / 100).replace(".", ",");

const STEP = 1.5;

// "Mi turno": mark what you have already done this turn. Marking an action blocks the
// other actions (same for the bonus action and the reaction) until you tap it again to
// undo it, or start a new turn. The state lives in TurnPlanner, never in the sheet.
// Spell slots sit at the bottom: they last the whole fight, so "Nuevo turno" leaves them alone.
export default function TurnTracker({ turn, state, setState, caster, spells, update }) {
  const options = useMemo(() => trackerOptions(turn), [turn]);
  const cap = movementCap(state, turn.speed.total);
  const surge = surgeActive(state);
  const started = turnStarted(state);

  const pick = (slot, option) => setState((s) => togglePick(s, slot, option));
  const move = (m) => setState((s) => moveBy(s, m, movementCap(s, turn.speed.total)));
  const attacks = (slot, n) => setState((s) => setAttacks(s, slot, n, turn.attacksPerAction));
  const reset = () => setState(emptyTurn());

  const slotProps = { state, onPick: pick, onAttacks: attacks, attacksPerAction: turn.attacksPerAction };

  return (
    <div className="mt-5 space-y-5">
      {/* Turn at a glance plus the reset, pinned while scrolling */}
      <div className="sticky top-[var(--nav-h)] z-30 -mx-4 border-y border-line/70 bg-ink/90 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-2">
          <ul className="grid min-w-0 flex-1 grid-cols-4 gap-1" aria-label="Resumen del turno">
            <StatusPill label="Mov." value={`${metres(Math.max(0, cap - state.moved))} m`} spent={state.moved >= cap} />
            <StatusPill label="Acción" spent={!!state.picks.accion && (!surge || !!state.picks.accion2)} />
            <StatusPill label="Adicional" spent={!!state.picks.adicional} />
            <StatusPill label="Reacción" spent={!!state.picks.reaccion} />
          </ul>
          <button
            type="button"
            onClick={reset}
            disabled={!started}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-gold/60 bg-gold/15 px-3 text-sm font-semibold text-gold-soft transition hover:bg-gold/25 disabled:cursor-default disabled:border-line disabled:bg-ink-2 disabled:font-normal disabled:text-parch-dim/60 sm:min-h-9"
          >
            <span aria-hidden="true">↺</span> Nuevo turno
          </button>
        </div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <MovementCard turn={turn} state={state} cap={cap} onMove={move} />

        <PickSlot title="Acción" slot="accion" options={options.accion} {...slotProps} />

        {surge ? (
          <div className="surgir">
            <PickSlot
              title="Acción extra · Acción súbita"
              slot="accion2"
              options={options.accion2}
              note="Una acción más este turno, que no puede ser la de Magia."
              {...slotProps}
            />
          </div>
        ) : null}

        <PickSlot title="Acción adicional" slot="adicional" options={options.adicional} {...slotProps} />
        <PickSlot title="Reacción" slot="reaccion" options={options.reaccion} {...slotProps} />

        {options.free.length ? (
          <FreeChecks options={options.free} state={state} onToggle={(o) => setState((s) => toggleFree(s, o))} />
        ) : null}
      </div>

      <SpellSlots caster={caster} spells={spells} update={update} />
    </div>
  );
}

function StatusPill({ label, value, spent }) {
  return (
    <li
      className={`flex min-h-9 min-w-0 flex-col items-center justify-center rounded-lg border px-1 text-center leading-tight transition-colors duration-300 ${
        spent ? "border-line bg-ink-2 text-parch-dim/60" : "border-gold/40 bg-gold/10 text-gold-soft"
      }`}
    >
      <span className="w-full truncate font-display text-[0.6rem] font-semibold uppercase tracking-[0.08em]">
        {label}
      </span>
      <span className="text-[0.72rem]">{value ?? (spent ? "Usada" : "Libre")}</span>
    </li>
  );
}

function SlotState({ picked }) {
  return picked ? (
    <span className="rounded-full border border-line bg-ink-2 px-2 py-0.5 text-xs text-parch-dim">Usada</span>
  ) : (
    <span className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs text-gold-soft">Disponible</span>
  );
}

function MovementCard({ turn, state, cap, onMove }) {
  const left = Math.max(0, cap - state.moved);
  const share = cap ? Math.min(100, (state.moved / cap) * 100) : 100;
  const dashed = cap > turn.speed.total;
  const standUp = (turn.groups.movimiento || []).some((e) => e.basic && e.slug === "derribado");
  const half = turn.speed.total / 2;

  return (
    <Section
      title="Movimiento"
      action={
        left > 0 ? (
          <span className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs text-gold-soft">Disponible</span>
        ) : (
          <SlotState picked />
        )
      }
    >
      <p className="flex items-baseline gap-2">
        <span className="font-display text-3xl font-bold text-parch">{metres(left)} m</span>
        <span className="text-sm text-parch-dim">
          restantes de {metres(cap)} m{dashed ? " (con Correr)" : ""}
        </span>
      </p>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-ink-2"
        role="progressbar"
        aria-label="Movimiento usado"
        aria-valuemin={0}
        aria-valuemax={cap}
        aria-valuenow={Math.min(state.moved, cap)}
        aria-valuetext={`${metres(state.moved)} de ${metres(cap)} m`}
      >
        <div className="h-full rounded-full bg-gold/70 transition-[width] duration-300 ease-out" style={{ width: `${share}%` }} />
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2">
        <MoveButton onClick={() => onMove(-STEP)} disabled={state.moved <= 0} label="Deshacer 1,5 m">
          −1,5
        </MoveButton>
        <MoveButton onClick={() => onMove(STEP)} disabled={left <= 0}>
          +1,5
        </MoveButton>
        <MoveButton onClick={() => onMove(STEP * 2)} disabled={left <= 0}>
          +3
        </MoveButton>
        <MoveButton onClick={() => onMove(left)} disabled={left <= 0}>
          Todo
        </MoveButton>
      </div>
      {standUp ? (
        <button
          type="button"
          onClick={() => onMove(half)}
          disabled={left < half}
          className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-line bg-ink-2 px-3 text-sm text-parch-dim transition hover:border-gold/50 hover:text-gold-soft disabled:cursor-default disabled:opacity-40 sm:min-h-9"
        >
          <RuleIcon slug="derribado" className="h-4 w-4" /> Levantarte del suelo (−{metres(half)} m)
        </button>
      ) : null}
      <p className="mt-2 text-xs text-parch-dim/80">En terreno difícil cada 1,5 m te cuesta 3 m: usa +3.</p>
    </Section>
  );
}

function MoveButton({ children, label, ...rest }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="min-h-11 rounded-lg border border-line bg-ink-2 px-2 font-display text-base font-semibold text-parch transition hover:border-gold/50 hover:text-gold-soft active:scale-95 disabled:cursor-default disabled:opacity-40 sm:min-h-9 sm:text-sm"
      {...rest}
    >
      {children}
    </button>
  );
}

// One exclusive slot (action, extra action, bonus action, reaction).
function PickSlot({ title, slot, options, note, state, onPick, onAttacks, attacksPerAction }) {
  const picked = state.picks[slot];
  // Last thing picked here, kept while the "Hiciste…" notice folds away after an undo.
  const [shown, setShown] = useState(picked);
  if (picked && picked !== shown) setShown(picked);
  const { features, basics, spells } = options;
  const all = [...features, ...basics, ...spells];
  const reason = (o) => blockReason(state, slot, o);
  const slotSpent = !picked && spells.some((o) => reason(o) === "spell-slot");
  const button = (o) => (
    <OptionButton key={o.key} option={o} picked={picked?.key === o.key} blocked={!!reason(o)} onClick={() => onPick(slot, o)} />
  );

  return (
    <Section title={title} action={<SlotState picked={!!picked} />}>
      {note ? <p className="mb-3 text-sm text-parch-dim">{note}</p> : null}
      {/* Notice and attack counter stay mounted and fold, so undoing animates too. */}
      <div data-open={picked ? "" : undefined} inert={!picked} className="fold">
        <div>
          {shown ? (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-gold/30 bg-gold/10 py-1.5 pr-1.5 pl-3 text-sm text-gold-soft">
              <p className="min-w-0 flex-1">
                Hiciste <span className="font-semibold">{shown.label}</span>.
              </p>
              <button
                type="button"
                onClick={() => onPick(slot, picked)}
                className="min-h-11 shrink-0 rounded-md border border-gold/40 px-3 text-xs font-semibold text-gold-soft transition hover:bg-gold/15 sm:min-h-8"
              >
                Deshacer
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {attacksPerAction > 1 ? (
        <div data-open={picked?.attack ? "" : undefined} inert={!picked?.attack} className="fold">
          <div>
            <AttackPips count={state.attacks[slot] ?? 0} max={attacksPerAction} onChange={(n) => onAttacks(slot, n)} />
          </div>
        </div>
      ) : null}

      {!all.length ? <p className="text-sm text-parch-dim/70">Nada que marcar.</p> : null}

      {features.length ? <ul className="grid gap-2 sm:grid-cols-2">{features.map(button)}</ul> : null}

      {basics.length ? (
        <ul className={`grid grid-cols-3 gap-2 sm:grid-cols-4 ${features.length ? "mt-3" : ""}`}>
          {basics.map(button)}
        </ul>
      ) : null}

      {spells.length ? (
        <div className="mt-3">
          <Label>Conjuros</Label>
          {slotSpent ? (
            <p className="surgir mt-1 text-xs text-parch-dim">
              Ya gastaste un espacio de conjuro este turno: aquí solo te quedan trucos.
            </p>
          ) : null}
          <div className="mt-1.5 space-y-2.5">
            {groupByLevel(spells, (o) => o.spellLevel).map((group) => (
              <div key={group.level}>
                <LevelHeading level={group.level} />
                <ul className="flex flex-wrap gap-1.5">{group.items.map(button)}</ul>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Section>
  );
}

function OptionButton({ option, picked, blocked, onClick }) {
  const tone = picked
    ? "border-gold bg-gold/20 text-gold-soft ring-1 ring-gold/50"
    : "border-line bg-ink-2/70 text-parch hover:border-gold/50";
  const base = `w-full rounded-lg border outline-none transition focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-35 ${tone}`;
  const isSpell = option.spellLevel != null;
  const isBasic = option.key.startsWith("b:");
  const check = picked ? (
    <span aria-hidden="true" className="pop-in shrink-0 text-gold">
      ✓
    </span>
  ) : null;

  return (
    <li className={isSpell ? "" : "min-w-0"}>
      <button
        type="button"
        onClick={onClick}
        disabled={blocked}
        aria-pressed={picked}
        title={option.label}
        className={
          isBasic
            ? `${base} flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-center`
            : isSpell
              ? `${base} flex min-h-11 items-center gap-1.5 px-3 py-2 text-left text-sm sm:min-h-9 sm:py-1`
              : `${base} flex min-h-11 items-center gap-2 px-3 py-2 text-left`
        }
      >
        {isBasic ? (
          <>
            <RuleIcon slug={option.icon} className={`h-6 w-6 ${picked ? "" : "text-gold-soft"}`} />
            <span className="w-full text-[0.78rem] leading-tight break-words">
              {picked ? (
                <span aria-hidden="true" className="pop-in inline-block">
                  ✓&nbsp;
                </span>
              ) : null}
              {option.short}
            </span>
          </>
        ) : isSpell ? (
          <>
            {check}
            {option.label}
          </>
        ) : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-sm font-semibold">{option.label}</span>
              <span className="block truncate text-xs text-parch-dim">
                {option.origin}
                {option.blockedByCondition ? " · tu ficha no cumple la condición" : ""}
              </span>
            </span>
            {check}
          </>
        )}
      </button>
    </li>
  );
}

// Attacks of the Attack action (Extra Attack): tap to count them.
function AttackPips({ count, max, onChange }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <Label>
        Ataques {count}/{max}
      </Label>
      <div className="flex gap-1.5">
        {Array.from({ length: max }, (_, i) => {
          const done = i < count;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onChange(done && i === count - 1 ? i : i + 1)}
              aria-label={`Ataque ${i + 1}${done ? ", hecho" : ""}`}
              aria-pressed={done}
              className={`grid h-11 w-11 place-items-center rounded-full border transition active:scale-95 sm:h-9 sm:w-9 ${
                done ? "border-gold bg-gold/25 text-gold-soft" : "border-line bg-ink-2 text-parch-dim hover:border-gold/50"
              }`}
            >
              <RuleIcon slug="atacar" className="h-5 w-5" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Once-per-turn effects and the free object interaction: independent checks, not a slot.
function FreeChecks({ options, state, onToggle }) {
  return (
    <Section title="Una vez por turno">
      <ul className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const done = !!state.free[o.key];
          return (
            <li key={o.key}>
              <button
                type="button"
                onClick={() => onToggle(o)}
                aria-pressed={done}
                className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition ${
                  done ? "border-line bg-ink-2 text-parch-dim" : "border-line bg-ink-2/70 text-parch hover:border-gold/50"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-xs ${
                    done ? "border-gold bg-gold/25 text-gold-soft" : "border-line"
                  }`}
                >
                  {done ? <span className="pop-in">✓</span> : ""}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${done ? "line-through decoration-gold/50" : ""}`}>{o.label}</span>
                  {o.origin ? <span className="block truncate text-xs text-parch-dim">{o.origin}</span> : null}
                  {o.surge ? (
                    <span className="block text-xs text-gold-dim">Márcala y se abre una acción extra.</span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
