// Where a character's skill proficiencies come from. Pure: plain data in, plain data out.
// No `@/` imports, so it runs under plain node too.
//
// - Fixed grants (background) apply on their own: they are derived at render time and
//   never written into `proficiencies.skills`, so changing the background moves them.
// - Choices (class list, some species traits, the Skilled feat) stay manual: the sheet
//   only counts how many the character is owed and how many it has marked.

import { SKILLS } from "./constants.js";

const SLUG_BY_LABEL = new Map(SKILLS.map((s) => [s.label, s.slug]));
const toSlugs = (labels = []) => labels.map((l) => SLUG_BY_LABEL.get(l)).filter(Boolean);

// Species traits that let you pick a skill (SRD 5.2.1). Keyed by species slug and checked
// against the trait name in the data, so a renamed or missing trait grants nothing.
const SPECIES_PICKS = {
  elfo: { rasgo: "Sentidos agudos", count: 1, options: ["Percepción", "Perspicacia", "Supervivencia"] },
  humano: { rasgo: "Diestro", count: 1, options: null },
};

// Feats that grant skill choices. Habilidoso: three skills or tools, in any mix.
const FEAT_PICKS = { habilidoso: { count: 3, orTools: true } };

const ANY = "Cualquiera";

/**
 * { charClass, background, species, featSlugs } → {
 *   granted: { [skillSlug]: string[] }   // fixed grants and their source labels
 *   picks: [{ source, count, options: skillSlug[] | null, orTools? }]  // null = any skill
 * }
 */
export function skillSources({ charClass = null, background = null, species = null, featSlugs = [] } = {}) {
  const granted = {};
  if (background) {
    for (const slug of toSlugs(background.competenciasHabilidades)) {
      (granted[slug] ||= []).push(`Trasfondo · ${background.nombre}`);
    }
  }

  const picks = [];
  const classPick = charClass?.competenciasHabilidades;
  if (classPick?.elige) {
    picks.push({
      source: `Clase · ${charClass.nombre}`,
      count: classPick.elige,
      options: (classPick.opciones || []).includes(ANY) ? null : toSlugs(classPick.opciones),
    });
  }

  const speciesPick = species ? SPECIES_PICKS[species.slug] : null;
  if (speciesPick && (species.rasgos || []).some((r) => r.nombre === speciesPick.rasgo)) {
    picks.push({
      source: `Especie · ${speciesPick.rasgo}`,
      count: speciesPick.count,
      options: speciesPick.options ? toSlugs(speciesPick.options) : null,
    });
  }

  // The background's origin feat counts like a chosen one.
  const feats = [...featSlugs, ...(background?.doteSlug ? [background.doteSlug] : [])];
  for (const slug of feats) {
    const pick = FEAT_PICKS[slug];
    if (pick) picks.push({ source: "Dote · Habilidoso", count: pick.count, options: null, orTools: pick.orTools });
  }

  return { granted, picks };
}

// Grade used for the maths: a granted skill is at least "proficient". Expertise you
// marked stays; the legacy "half" grade is superseded by the grant.
export function effectiveSkillGrades(stored = {}, granted = {}) {
  return Object.fromEntries(
    SKILLS.map(({ slug }) => {
      const grade = stored[slug] ?? "none";
      return [slug, granted[slug] && grade !== "expert" ? "proficient" : grade];
    })
  );
}

// Skills the player marked by hand (proficient or expert) that no fixed grant covers.
export function manualSkillPicks(stored = {}, granted = {}) {
  return SKILLS.filter(({ slug }) => !granted[slug] && ["proficient", "expert"].includes(stored[slug])).map(
    (s) => s.slug
  );
}
