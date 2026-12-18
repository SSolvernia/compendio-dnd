"use client";

import { useMemo, useState } from "react";
import { SRD } from "@/data/srd";
import { createCharacter, setIn } from "@/lib/character/schema";
import { deriveCharacter } from "@/lib/character/derive";
import { usePhbOrigins, withPhbOrigins } from "@/lib/character/phb-extras";
import SheetToolbar from "./SheetToolbar";
import Identity from "./Identity";
import CombatBar from "./CombatBar";
import AbilityColumn from "./AbilityColumn";
import StatsRow from "./StatsRow";
import Features from "./Features";
import Spells from "./Spells";
import Equipment from "./Equipment";

// Layout modeled after the official 2024 player sheet: identity + combat band on top,
// ability column (saves + skills inside each ability) on the left, quick stats and the
// rest of the content on the right.
// `sheetId`, `initialUpdatedAt` and `initialCharacter` come from /personaje/[id] (a sheet
// saved in the account); without them the sheet starts empty and lives only in memory
// until it is saved.
export default function CharacterSheet({ sheetId = null, initialUpdatedAt = null, initialCharacter = null }) {
  // SRD data plus, when signed in, the PHB 2024 backgrounds and origin feats.
  const origins = usePhbOrigins();
  const srd = useMemo(() => withPhbOrigins(SRD, origins), [origins]);
  const [character, setCharacter] = useState(() => initialCharacter ?? createCharacter());

  // Immutable update by key path: update(["abilities","FUE"], 16).
  const update = (path, value) => setCharacter((c) => setIn(c, path, value));

  // Every derived stat recomputes here (no useEffect).
  const derived = useMemo(() => deriveCharacter(character, srd), [character, srd]);

  const props = { character, derived, srd, update, setCharacter };

  return (
    <div className="relative z-10 mx-auto max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-4 text-center sm:mb-6 print:hidden">
        <p className="font-display text-[0.7rem] uppercase tracking-[0.35em] text-gold-dim">
          Dungeons &amp; Dragons · Reglas 2024
        </p>
        <h1 className="mt-2 bg-gradient-to-b from-gold-soft to-gold-dim bg-clip-text font-display text-3xl font-bold tracking-wide text-transparent sm:text-5xl">
          Ficha de personaje
        </h1>
        <p className="mx-auto mt-2 hidden max-w-xl text-sm text-parch-dim sm:block">
          Edita los campos y todo se calcula solo: modificadores, CA, competencia,
          salvaciones, CD de conjuros y más.
        </p>
      </header>

      <SheetToolbar
        character={character}
        setCharacter={setCharacter}
        sheetId={sheetId}
        initialUpdatedAt={initialUpdatedAt}
        initialCharacter={initialCharacter}
      />

      <SectionNav />

      <div className="mt-5 space-y-5">
        {/* Banda superior: identidad + combate (como la cabecera de la hoja oficial) */}
        <div className="grid items-start gap-5 xl:grid-cols-[2fr_3fr]">
          <Identity {...props} id="ficha-identidad" className="xl:order-last" />
          <CombatBar {...props} id="ficha-combate" />
        </div>

        {/* Cuerpo: columna de características | contenido */}
        <div className="grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
          <AbilityColumn {...props} id="ficha-atributos" />
          <div className="min-w-0 space-y-5">
            <StatsRow {...props} />
            <div className="grid items-start gap-5 2xl:grid-cols-2">
              <Features {...props} id="ficha-rasgos" />
              <div className="min-w-0 space-y-5">
                <Spells {...props} id="ficha-conjuros" />
                <Equipment {...props} id="ficha-equipo" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="mt-12 border-t border-line pt-6 text-center text-xs leading-relaxed text-parch-dim/70 print:hidden">
        <p>
          Reglas y datos de juego del{" "}
          <a
            className="text-gold-dim underline decoration-dotted underline-offset-2 hover:text-gold-soft"
            href="https://www.dndbeyond.com/srd"
            target="_blank"
            rel="noreferrer"
          >
            SRD 5.2.1
          </a>{" "}
          © Wizards of the Coast, bajo licencia{" "}
          <a
            className="text-gold-dim underline decoration-dotted underline-offset-2 hover:text-gold-soft"
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
          >
            CC BY 4.0
          </a>
          . Proyecto de fans sin ánimo de lucro.
        </p>
      </footer>
    </div>
  );
}

const SECTIONS = [
  ["ficha-identidad", "Identidad"],
  ["ficha-combate", "Combate"],
  ["ficha-atributos", "Atributos"],
  ["ficha-rasgos", "Rasgos"],
  ["ficha-conjuros", "Conjuros"],
  ["ficha-equipo", "Equipo"],
];

// Phones and tablets: the sheet is one long column, so a pinned row of jump buttons
// (same pattern as Combate). Buttons, not #links: no history entry per tap.
function SectionNav() {
  return (
    <nav
      aria-label="Secciones de la ficha"
      className="sticky top-[var(--nav-h)] z-30 -mx-4 mt-4 border-y border-line/70 bg-ink/90 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden print:hidden"
    >
      {/* The right edge fades: more chips scroll in from there. */}
      <ul className="flex gap-1.5 overflow-x-auto [mask-image:linear-gradient(to_right,black_85%,transparent)] [scrollbar-width:none]">
        {SECTIONS.map(([target, label]) => (
          <li key={target} className="shrink-0 last:pr-6">
            <button
              type="button"
              onClick={() => document.getElementById(target)?.scrollIntoView()}
              className="flex min-h-9 items-center rounded-full border border-line bg-ink-2 px-2.5 font-display text-[0.68rem] font-semibold whitespace-nowrap text-parch-dim transition hover:border-gold/50 hover:text-gold-soft"
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
