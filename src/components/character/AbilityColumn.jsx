"use client";

import { ABILITIES, SKILLS } from "@/lib/character/constants";
import { withSign, gradeBonus } from "@/lib/character/calculations";
import { SALVACION_LABEL } from "@/lib/dnd";
import { Label, HelpTip, ToolHelp } from "./ui";

// Proficiency grade cycle for the skill toggles.
const CYCLE = { none: "proficient", proficient: "expert", expert: "none" };
const GLYPH = { none: "○", proficient: "●", expert: "★" };
const GRADE_LABEL = { none: "Sin competencia", proficient: "Competente", expert: "Experto", half: "Media competencia" };

// Column matching the official 2024 sheet: proficiency bonus on top, one block per
// ability with its saving throw and skills inside, equipment training at the bottom.
export default function AbilityColumn({ character, derived, srd, update, id }) {
  const grades = character.proficiencies.skills;
  const charClass = srd.classes?.[character.identity.classSlug];
  const background = srd.backgrounds?.[character.identity.backgroundSlug];

  // Skills the class offers to pick (✦). Bardo lists "Cualquiera" = all of them.
  const offered = charClass?.competenciasHabilidades?.opciones || [];
  const allOffered = offered.includes("Cualquiera");
  const offeredSet = new Set(offered);

  const granted = derived.skillSources.granted;
  // A skill your background grants is always proficient: its toggle only adds or
  // removes expertise on top (stored "expert" ↔ none).
  const cycleSkill = (slug) => {
    const current = grades[slug] ?? "none";
    const next = granted[slug] ? (current === "expert" ? "none" : "expert") : CYCLE[current];
    update(["proficiencies", "skills", slug], next);
  };

  return (
    <div id={id} className="scroll-mt-16 space-y-3">
      {/* Bonificador por competencia (arriba, como la hoja oficial) */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-panel/60 px-4 py-3">
        <HelpTip
          align="start"
          text={`Se suma a las tiradas en las que eres competente: habilidades, salvaciones, ataques y conjuros. Sube con tu nivel (nivel ${derived.level}).`}
        >
          <Label>Bonificador por competencia</Label>
        </HelpTip>
        <span className="font-display text-2xl font-bold text-gold-soft">
          {withSign(derived.prof)}
        </span>
      </div>

      <SkillSourcesSummary derived={derived} />

      {/* Un bloque por característica */}
      {ABILITIES.map((abi) => (
        <AbilityBlock
          key={abi}
          abi={abi}
          character={character}
          derived={derived}
          update={update}
          grades={derived.skillGrades}
          granted={granted}
          cycleSkill={cycleSkill}
          allOffered={allOffered}
          offeredSet={offeredSet}
        />
      ))}

      {/* Entrenamiento y competencias con equipo (abajo, como la hoja oficial) */}
      {charClass || background ? (
        <div className="rounded-xl border border-line bg-panel/60 p-4 text-sm">
          <Label>Entrenamiento con equipo</Label>
          <ul className="mt-1.5 space-y-1 text-parch-dim">
            {charClass ? (
              <>
                <li>
                  <span className="text-parch">Armaduras:</span>{" "}
                  {charClass.armaduras?.length ? charClass.armaduras.join(", ") : "Ninguna"}
                </li>
                <li>
                  <span className="text-parch">Armas:</span>{" "}
                  {charClass.armas?.length ? charClass.armas.join(", ") : "Ninguna"}
                </li>
              </>
            ) : null}
            {background?.competenciaHerramientas?.length ? (
              <li>
                <span className="text-parch">Herramientas:</span>{" "}
                {background.competenciaHerramientas.map((name, i) => {
                  const tool = srd.tools?.[background.herramientasSlugs?.[i]];
                  return (
                    <span key={name}>
                      {i > 0 ? ", " : ""}
                      {tool ? (
                        <HelpTip align="start" text={<ToolHelp tool={tool} />}>{name}</HelpTip>
                      ) : (
                        name
                      )}
                    </span>
                  );
                })}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      <p className="px-1 text-[0.65rem] text-parch-dim/70">
        Pulsa el círculo para alternar: ○ nada · ● competente · ★ experto. ✦ = habilidad
        ofrecida por tu clase. «Trasfondo» = competencia automática de tu trasfondo (el círculo
        solo añade o quita pericia).
        {derived.jackOfAllTrades ? (
          <> ◐ = sin competencia, pero sumas {withSign(derived.jackOfAllTrades)} por Aprendiz de mucho (ya incluido).</>
        ) : null}{" "}
        Toca los nombres para ver qué hacen.
      </p>
    </div>
  );
}

function AbilityBlock({ abi, character, derived, update, grades, granted, cycleSkill, allOffered, offeredSet }) {
  const skills = SKILLS.filter((s) => s.ability === abi);
  const saveProficient = !!character.proficiencies.saves[abi];

  const saveHelp = (
    <>
      Tirada para resistir efectos que ponen a prueba tu {SALVACION_LABEL[abi]}.
      <span className="mt-1.5 block border-t border-line pt-1.5 text-gold-soft">
        Bono: {withSign(derived.mods[abi])} ({abi})
        {saveProficient ? ` ${withSign(derived.prof)} (competencia)` : ""} ={" "}
        {withSign(derived.saves[abi])}
      </span>
    </>
  );

  return (
    <div className="rounded-xl border border-line bg-panel/60 p-3">
      {/* Cabecera: en móvil, una fila (nombre · modificador · puntuación) para ahorrar alto;
          desde lg, nombre arriba y números centrados como la hoja oficial. */}
      <div className="flex items-center gap-3 lg:flex-col lg:gap-1">
      <Label className="min-w-0 flex-1 text-[0.7rem] lg:flex-none lg:text-center lg:text-[0.62rem]">{SALVACION_LABEL[abi]}</Label>
      <div className="flex items-center justify-center gap-3">
        <span className="font-display text-3xl font-bold leading-tight text-gold-soft">
          {withSign(derived.mods[abi])}
        </span>
        <input
          type="number"
          min={1}
          max={30}
          value={character.abilities[abi]}
          onChange={(e) =>
            update(["abilities", abi], Math.max(1, Math.min(30, Number(e.target.value) || 0)))
          }
          aria-label={`Puntuación de ${SALVACION_LABEL[abi]}`}
          title="Puntuación de característica"
          className="w-14 rounded-lg border border-line bg-ink-2 px-2 py-1 text-center font-display text-lg text-parch outline-none transition focus:border-gold/60 focus:ring-1 focus:ring-gold/40"
        />
      </div>
      </div>

      {/* Salvación + habilidades de esta característica */}
      <ul className="mt-2 space-y-1 border-t border-line pt-2">
        <li className="flex items-center gap-2 rounded-lg bg-ink-2 px-2 py-1.5">
          <button
            onClick={() => update(["proficiencies", "saves", abi], !saveProficient)}
            aria-label={`Competencia en salvación de ${SALVACION_LABEL[abi]}`}
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[0.7rem] transition sm:h-5 sm:w-5 sm:text-[0.6rem] ${
              saveProficient
                ? "border-gold bg-gold text-ink"
                : "border-line text-transparent hover:border-gold/40"
            }`}
          >
            ●
          </button>
          <span className="min-w-0 flex-1 text-sm text-parch">
            <HelpTip align="start" text={saveHelp}>Tirada de salvación</HelpTip>
          </span>
          <span className="font-mono text-sm text-gold-soft">{withSign(derived.saves[abi])}</span>
        </li>

        {skills.map((s) => {
          const grade = grades[s.slug] ?? "none";
          const bonus = derived.skills[s.slug];
          const isOffered = allOffered || offeredSet.has(s.label);
          const compBonus = gradeBonus(grade, derived.prof);
          const grantedBy = granted[s.slug];
          // Bard's "Aprendiz de mucho": half proficiency where you have none (see derive.js).
          const jack = grade === "none" ? derived.jackOfAllTrades : 0;
          return (
            <li key={s.slug} className="flex items-center gap-2 rounded-lg bg-ink-2 px-2 py-1.5">
              <button
                onClick={() => cycleSkill(s.slug)}
                title={
                  grantedBy
                    ? `${GRADE_LABEL[grade]} · competencia de ${grantedBy.join(", ")}${grade === "expert" ? "" : ". Toca para añadir pericia"}`
                    : jack
                      ? "Sin competencia · Aprendiz de mucho (+½)"
                      : GRADE_LABEL[grade]
                }
                aria-label={`${s.label}: ${GRADE_LABEL[grade]}${grantedBy ? `, por ${grantedBy.join(", ")}` : ""}${jack ? ", con Aprendiz de mucho" : ""}`}
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-md border text-xs transition sm:h-5 sm:w-5 ${
                  grade === "none"
                    ? `border-line hover:border-gold/40 ${jack ? "text-gold-dim" : "text-parch-dim/60"}`
                    : "border-gold/60 bg-gold/10 text-gold-soft"
                }`}
              >
                {jack ? "◐" : GLYPH[grade]}
              </button>
              <span className="min-w-0 flex-1 text-sm leading-tight text-parch">
                <HelpTip
                  align="start"
                  text={
                    <>
                      <b className="text-parch">{s.label}</b> ({SALVACION_LABEL[abi]}). {s.description}
                      <span className="mt-1.5 block border-t border-line pt-1.5 text-gold-soft">
                        Bono: {withSign(derived.mods[abi])} ({abi})
                        {compBonus
                          ? ` ${withSign(compBonus)} (${GRADE_LABEL[grade].toLowerCase()}${grantedBy && grade !== "expert" ? `: ${grantedBy.join(", ")}` : ""})`
                          : ""}
                        {jack ? ` ${withSign(jack)} (Aprendiz de mucho)` : ""} = {withSign(bonus)}
                      </span>
                    </>
                  }
                >
                  {s.label}
                </HelpTip>
                {grantedBy ? (
                  <span
                    title={grantedBy.join(", ")}
                    className="ml-1.5 rounded border border-gold/40 bg-gold/10 px-1 align-[0.1em] font-display text-[0.55rem] font-semibold uppercase tracking-[0.08em] text-gold-soft"
                  >
                    Trasfondo
                  </span>
                ) : isOffered ? (
                  <span title="Habilidad ofrecida por tu clase" className="ml-1 text-gold-dim">
                    ✦
                  </span>
                ) : null}
              </span>
              <span className="font-mono text-sm text-gold-soft">{withSign(bonus)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const SKILL_LABEL = Object.fromEntries(SKILLS.map((s) => [s.slug, s.label]));

// Where your skill proficiencies come from: the automatic ones (background) and the
// choices still made by hand (class list, species trait, Habilidoso), with a count of
// the skills you marked so you can tell whether any is missing.
function SkillSourcesSummary({ derived }) {
  const { granted, picks } = derived.skillSources;
  const grantedList = Object.entries(granted);
  if (!grantedList.length && !picks.length) return null;

  const bySource = {};
  for (const [slug, sources] of grantedList) for (const src of sources) (bySource[src] ||= []).push(SKILL_LABEL[slug]);
  const required = picks.filter((p) => !p.orTools).reduce((n, p) => n + p.count, 0);
  const optional = picks.filter((p) => p.orTools).reduce((n, p) => n + p.count, 0);
  const marked = derived.manualSkills.length;
  const missing = Math.max(0, required - marked);
  const extra = Math.max(0, marked - required - optional);

  return (
    <div className="rounded-xl border border-line bg-panel/60 px-4 py-3 text-sm">
      <Label>Competencias en habilidades</Label>
      <ul className="mt-2 space-y-1.5">
        {Object.entries(bySource).map(([source, labels]) => (
          <li key={source} className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-0.5 text-gold-soft">✓</span>
            <span className="min-w-0 text-parch-dim">
              <span className="text-parch">{source}:</span> {labels.join(", ")}{" "}
              <span className="text-xs text-gold-dim">(automáticas)</span>
            </span>
          </li>
        ))}
        {picks.map((p, i) => (
          <li key={`${p.source}-${i}`} className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-0.5 text-parch-dim">✎</span>
            <span className="min-w-0 text-parch-dim">
              <span className="text-parch">{p.source}:</span>{" "}
              {p.orTools ? `hasta ${p.count} habilidades o herramientas` : `elige ${p.count}`}
              {p.options ? ` entre ${p.options.map((o) => SKILL_LABEL[o]).join(", ")}` : p.orTools ? "" : " (cualquiera)"}
            </span>
          </li>
        ))}
      </ul>
      {picks.length ? (
        <p
          className={`mt-2.5 rounded-lg border px-2.5 py-1.5 text-xs ${
            missing || extra ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-gold/30 bg-gold/10 text-gold-soft"
          }`}
        >
          Marcadas a mano: <span className="font-semibold">{marked}</span> de {required}
          {optional ? ` (+ hasta ${optional} de Habilidoso)` : ""}.{" "}
          {missing
            ? `Te ${missing === 1 ? "falta 1" : `faltan ${missing}`}: márcalas con el círculo.`
            : extra
              ? `Hay ${extra} de más: revisa cuáles te corresponden.`
              : "Todo cuadra."}
        </p>
      ) : null}
    </div>
  );
}
