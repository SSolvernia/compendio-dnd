"use client";

import { useRef, useState } from "react";
import { withSign } from "@/lib/character/calculations";
import DetailSheet, { SheetLead, SheetPoints } from "./DetailSheet";
import RuleIcon from "./RuleIcon";

// Metres with a decimal comma ("4,5").
const metres = (n) => String(Math.round(n * 100) / 100).replace(".", ",");

// The character's own numbers for a rule, shown above the general explanation.
// Returns null when the sheet adds nothing to it.
function personalNote(slug, turn, derived) {
  const skill = (key) => withSign(derived.skills[key] ?? 0);
  switch (slug) {
    case "atacar": {
      const n = turn.attacksPerAction;
      const dc = 8 + derived.prof + derived.mods.FUE;
      return `${n} ${n === 1 ? "ataque" : "ataques"} por acción · agarre y empujón: CD ${dc}`;
    }
    case "correr":
      return `Corriendo te mueves hasta ${metres(turn.speed.dash)} m este turno.`;
    case "esquivar":
      return `Tu salvación de Destreza: ${withSign(derived.saves.DES ?? 0)}`;
    case "ayudar":
      return `Tu Medicina: ${skill("medicina")}`;
    case "esconderse":
      return `Tu Sigilo: ${skill("sigilo")}`;
    case "influir":
      return `Engaño ${skill("engano")} · Interpretación ${skill("interpretacion")} · Intimidación ${skill("intimidacion")} · Persuasión ${skill("persuasion")} · Trato con animales ${skill("trato-con-animales")}`;
    case "magia":
      return turn.caster
        ? `CD de conjuros ${turn.caster.dc} · ataque de conjuro ${withSign(turn.caster.attack)}`
        : null;
    case "dividir-movimiento":
      return `Tienes ${metres(turn.speed.total)} m para repartir este turno.`;
    case "trepar-nadar-arrastrarte":
      return `Tu Atletismo: ${skill("atletismo")}`;
    case "derribado":
      return `Levantarte te cuesta ${metres(turn.speed.total / 2)} m.`;
    default:
      return null;
  }
}

// Basic rules of one turn slot as icon tiles. A tile shows only the icon and a short
// name; tapping it opens the explanation.
export function BasicRuleGrid({ items, slotLabel, turn, derived }) {
  const [openSlug, setOpenSlug] = useState(null);
  const tiles = useRef({});
  const index = items.findIndex((r) => r.slug === openSlug);
  const rule = items[index] ?? null;

  const close = () => {
    // Hand the focus back to the tile that opened the sheet.
    tiles.current[openSlug]?.focus();
    setOpenSlug(null);
  };

  return (
    <>
      <ul className="grid grid-cols-4 gap-x-1 gap-y-2 sm:grid-cols-6">
        {items.map((r) => (
          <li key={r.slug}>
            <button
              type="button"
              ref={(el) => {
                tiles.current[r.slug] = el;
              }}
              onClick={() => setOpenSlug(r.slug)}
              aria-haspopup="dialog"
              aria-label={r.nombre}
              title={r.nombre}
              className="group flex w-full flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 outline-none"
            >
              <span className="grid h-12 w-12 place-items-center rounded-full border border-line bg-ink-2 text-gold-soft shadow-[inset_0_0_12px_rgba(216,177,90,0.08)] transition group-hover:border-gold/60 group-hover:bg-gold/10 group-focus-visible:border-gold group-focus-visible:ring-2 group-focus-visible:ring-gold/40 group-active:scale-95">
                <RuleIcon slug={r.slug} />
              </span>
              <span className="w-full text-center text-[0.78rem] leading-tight break-words text-parch-dim transition group-hover:text-parch">
                {r.corto || r.nombre}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {rule ? (
        <DetailSheet
          title={rule.nombre}
          eyebrow={`${slotLabel} · regla básica`}
          icon={rule.slug}
          previous={step(items[index - 1])}
          next={step(items[index + 1])}
          onGo={setOpenSlug}
          onClose={close}
          resetKey={rule.slug}
        >
          <SheetLead>{rule.resumen}</SheetLead>
          <PersonalNote>{personalNote(rule.slug, turn, derived)}</PersonalNote>
          <SheetPoints
            items={(rule.detalle || []).map((d) => ({
              ...d,
              badge: d.habilidad ? withSign(derived.skills[d.habilidad] ?? 0) : null,
            }))}
          />
          {rule.pagina ? <p className="mt-4 text-xs text-parch-dim/60">SRD 5.2.1, p. {rule.pagina}</p> : null}
        </DetailSheet>
      ) : null}
    </>
  );
}

// A neighbouring rule, as the sheet's previous / next button.
const step = (r) => (r ? { key: r.slug, label: r.corto || r.nombre, name: r.nombre, icon: r.slug } : null);

function PersonalNote({ children }) {
  if (!children) return null;
  return (
    <p className="mt-3 rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-sm leading-snug text-gold-soft">
      <span className="mr-1.5 font-display text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-gold-dim">
        Tu personaje
      </span>
      {children}
    </p>
  );
}
