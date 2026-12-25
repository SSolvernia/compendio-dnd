// Derived-stats aggregator. Takes the character (inputs) plus the SRD data indexed by
// slug and returns everything computed. Pure: no React.

import * as C from "./calculations.js";
import { ABILITIES, SKILLS, BASE_SPEED } from "./constants.js";
import { maxNivelConjuro } from "@/lib/dnd";
import { effectiveSkillGrades, manualSkillPicks, skillSources } from "./skill-proficiencies.js";

// character: see schema.js. srd: { classes, species, backgrounds, feats, tools, equipment }.
export function deriveCharacter(character, srd = {}) {
  const { abilities, proficiencies } = character;
  const level = Math.max(1, Math.min(20, Number(character.identity.level) || 1));

  const charClass = srd.classes?.[character.identity.classSlug] || null;
  const species = srd.species?.[character.identity.speciesSlug] || null;
  const lineage = species?.linajes?.lista.find((l) => l.slug === character.identity.lineageSlug) || null;
  const hitDie = charClass?.dadoGolpe ?? "d8";
  const castingAbility = charClass?.caracteristicaLanzamiento ?? null;
  const casterType =
    charClass?.lanzador && charClass.lanzador !== "ninguno" ? charClass.lanzador : null;

  const prof = C.proficiencyBonus(level);

  const mods = Object.fromEntries(
    ABILITIES.map((a) => [a, C.abilityModifier(abilities[a])])
  );

  const saves = Object.fromEntries(
    ABILITIES.map((a) => [a, C.saveBonus(a, abilities, proficiencies, level)])
  );

  // Bard 2+ "Aprendiz de mucho": read from the class data, never stored in the sheet.
  const jackOfAllTrades = (charClass?.rasgosPorNivel || []).some(
    (f) => f.slug === "aprendiz-de-mucho" && f.nivel <= level
  );

  // Skill proficiencies: the background's apply on their own (derived, never stored);
  // class, species and feat choices are the grades the player marked.
  const background = srd.backgrounds?.[character.identity.backgroundSlug] || null;
  const sources = skillSources({
    charClass,
    background,
    species,
    featSlugs: character.traits?.featSlugs || [],
  });
  const skillGrades = effectiveSkillGrades(proficiencies?.skills, sources.granted);
  const effective = { ...proficiencies, skills: skillGrades };

  const skills = Object.fromEntries(
    SKILLS.map((s) => [s.slug, C.skillBonus(s.slug, abilities, effective, level, 0, jackOfAllTrades)])
  );

  const ac = C.calculateAC(
    abilities,
    character.equipment,
    charClass?.formulasCA || [],
    character.combat?.acBonus || 0
  );

  const maxHP = C.calculateMaxHP({
    level,
    hitDie,
    abilities,
    mode: character.hp.mode,
    manualMax: character.hp.maxOverride,
  });

  // Spells the species and its lineage grant (Thaumaturgy, the fiendish legacy's cantrip…),
  // reached at the character's level: always prepared, outside the class limits.
  const speciesSpells = [
    ...(species?.conjuros || []).map((c) => ({ ...c, origin: c.rasgo ?? species.nombre })),
    ...(lineage?.conjuros || []).map((c) => ({ ...c, origin: lineage.nombre })),
  ].filter((c, i, all) => c.nivel <= level && all.findIndex((o) => o.id === c.id) === i);

  const caster = castingAbility
    ? {
        ability: castingAbility,
        dc: C.spellSaveDC(abilities, level, castingAbility),
        attack: C.spellAttack(abilities, level, castingAbility),
        slots: C.spellSlots(casterType, level),
        maxSpellLevel: casterType ? maxNivelConjuro(casterType, level) : 0,
        type: casterType,
        // Class-table columns from the SRD (null when the class lacks them).
        knownCantrips: charClass?.trucosPorNivel?.[level - 1] ?? null,
        maxPrepared: charClass?.conjurosPreparadosPorNivel?.[level - 1] ?? null,
      }
    : null;

  return {
    level,
    prof,
    mods,
    saves,
    skills,
    ac,
    maxHP,
    initiative: C.initiative(abilities, character.combat?.initiativeBonus || 0),
    passivePerception: C.passivePerception(abilities, effective, level, 0, jackOfAllTrades),
    skillGrades,
    skillSources: sources,
    manualSkills: manualSkillPicks(proficiencies?.skills, sources.granted),
    // Half proficiency on untrained skills (0 when the class lacks the feature).
    jackOfAllTrades: jackOfAllTrades ? Math.floor(prof / 2) : 0,
    carryingCapacity: C.carryingCapacity(abilities),
    speed: lineage?.velocidad ?? species?.velocidad ?? BASE_SPEED,
    lineage,
    speciesSpells,
    size: species?.tamaño ?? null,
    hitDie,
    caster,
    className: charClass?.nombre ?? null,
  };
}
