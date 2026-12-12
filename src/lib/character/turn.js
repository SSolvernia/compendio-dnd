// Turn-actions engine: what a character can do on their turn (movement, action, bonus
// action, reaction and free effects), derived from class, subclass, level, species,
// feats, equipped weapons and prepared spells. Pure: no React, no data imports — the
// caller passes every catalog in, so private (non-SRD) data never has to be bundled here.

import { withSign } from "./calculations.js";
import { SUBCLASS_LEVEL } from "./constants.js";

// Display order of the turn slots. Keys match the `tipo` values in the action data.
// `short` is the label for tight spaces (the jump buttons on phones).
export const TURN_SLOTS = [
  { key: "movimiento", label: "Movimiento", short: "Movimiento" },
  { key: "accion", label: "Acción", short: "Acción" },
  { key: "adicional", label: "Acción adicional", short: "Adicional" },
  { key: "reaccion", label: "Reacción", short: "Reacción" },
  { key: "turno", label: "Sin coste en tu turno", short: "Gratis" },
];

const MARTIAL_ARTS_DIE = [
  [17, "1d12"],
  [11, "1d10"],
  [5, "1d8"],
  [1, "1d6"],
];

const hasProp = (weapon, re) => (weapon.propiedades || []).some((p) => re.test(p));
const isLight = (w) => hasProp(w, /^liger[ao]$/i);
const isFinesse = (w) => hasProp(w, /^sutil/i);
const isRanged = (w) => w.tipo === "distancia";

// Range of a weapon from its "Arrojadiza (alcance 6/18)" / "Munición (alcance 24/96; flecha)" property.
function weaponRange(w) {
  const reach = hasProp(w, /^gran alcance/i) ? "3 m" : "1,5 m";
  for (const p of w.propiedades || []) {
    const m = p.match(/alcance\s+([\d,]+)\/([\d,]+)/i);
    if (!m) continue;
    const range = `${m[1]}/${m[2]} m`;
    return isRanged(w) ? range : `${reach} · lanzada ${range}`;
  }
  return reach;
}

// Is the character proficient with this SRD weapon? `armas` is the class list
// ("Sencillas", "Marciales", "Marciales ligeras", "Marciales ligeras o sutiles").
function isProficient(weapon, armas = []) {
  if (weapon.categoria === "sencilla") return armas.some((a) => /^sencillas/i.test(a));
  return armas.some((a) => {
    if (/^marciales$/i.test(a)) return true;
    if (/^marciales ligeras o sutiles/i.test(a)) return isLight(weapon) || isFinesse(weapon);
    if (/^marciales ligeras/i.test(a)) return isLight(weapon);
    return false;
  });
}

// Fills the placeholders allowed in the action data ({competencia}, {mod.FUE}, {cd.SAB}…).
function fillTemplate(text, ctx) {
  if (!text) return text;
  return text
    // "{mod.SAB} (mín. 1)" → plain count with a floor of 1.
    .replace(/\{mod\.(\w+)\} \((?:mín\.|mínimo) \+?1\)/g, (_, a) => String(Math.max(1, ctx.mods[a] ?? 0)))
    // "{mod.SAB} PG" / "{mod.SAB} de daño" / "{mod.CAR} × 1,5 km" → plain amount (no sign).
    .replace(/\{mod\.(\w+)\}(?= (?:PG|de daño|×))/g, (_, a) => String(ctx.mods[a] ?? 0))
    .replace(/\+ \{mod\.(\w+)\}/g, (_, a) => {
      const m = ctx.mods[a] ?? 0;
      return m < 0 ? `− ${Math.abs(m)}` : `+ ${m}`;
    })
    .replace(/\{(\w+)(?:\.(\w+))?\}/g, (whole, key, arg) => {
      switch (key) {
        case "competencia":
          return String(ctx.prof);
        case "nivel":
          return String(ctx.level);
        case "mitadNivel":
          return String(Math.ceil(ctx.level / 2));
        case "mod":
          return withSign(ctx.mods[arg] ?? 0);
        case "cd":
          return String(8 + ctx.prof + (ctx.mods[arg] ?? 0));
        case "cdConjuros":
          return ctx.spellDC != null ? String(ctx.spellDC) : "—";
        default:
          return whole;
      }
    });
}

const appliesAt = (entry, level) =>
  level >= (entry.nivel ?? 1) && (entry.hastaNivel == null || level <= entry.hastaNivel);

// Simple conditions the engine can check from the sheet; anything else is shown as-is.
function conditionMet(condition, equipment) {
  if (!condition) return true;
  const armor = equipment?.equippedArmor;
  if (/sin armadura pesada/i.test(condition)) return armor?.tipo !== "pesada";
  if (/sin armadura/i.test(condition)) {
    const noShield = /escudo/i.test(condition) ? !equipment?.equippedShield : true;
    return !armor && noShield;
  }
  return true;
}

// Spell casting time → turn slot (null = takes longer than a turn).
export function spellSlot(tiempo = "") {
  if (/^acción adicional/i.test(tiempo)) return "adicional";
  if (/^reacción/i.test(tiempo)) return "reaccion";
  if (/^acción/i.test(tiempo)) return "accion";
  return null;
}

/**
 * @param character sheet state (schema.js)
 * @param derived   deriveCharacter() output
 * @param data {
 *   srd,            // SRD index (src/data/srd): classes, species, feats, equipment
 *   actions,        // SRD action overlay (src/data/srd/acciones): { basics, classes, species, feats }
 *   spells,         // spells.json
 *   extraSubclasses // optional extra subclasses [{ claseSlug, slug, nombre, acciones }]
 * }
 */
export function deriveTurnActions(character, derived, data) {
  const { srd, actions, spells = [], extraSubclasses = [] } = data;
  const { level, prof, mods } = derived;
  const id = character.identity;
  const equipment = character.equipment || {};
  const charClass = srd.classes?.[id.classSlug] || null;
  const species = srd.species?.[id.speciesSlug] || null;
  const classActions = actions.classes?.[id.classSlug] || null;
  const ctx = { level, prof, mods, spellDC: derived.caster?.dc ?? null };

  const hasFeature = (slug) =>
    (charClass?.rasgosPorNivel || []).some((f) => f.slug === slug && f.nivel <= level);

  // --- Subclass (SRD overlay or an extra catalog) ---
  let subclass = null;
  if (charClass && id.subclassSlug && level >= SUBCLASS_LEVEL) {
    const srdSub = (charClass.subclases || []).find((s) => s.slug === id.subclassSlug);
    if (srdSub) {
      subclass = { nombre: srdSub.nombre, acciones: classActions?.subclases?.[srdSub.slug] || [], extra: false };
    } else {
      const extra = extraSubclasses.find((s) => s.claseSlug === id.classSlug && s.slug === id.subclassSlug);
      if (extra) subclass = { nombre: extra.nombre, acciones: extra.acciones || [], extra: true };
    }
  }

  // --- Collect overlay entries with their origin ---
  const entries = [];
  const push = (list, origin, lvl) => {
    for (const e of list || []) {
      if (!appliesAt(e, lvl)) continue;
      entries.push({
        ...e,
        origin,
        resumen: fillTemplate(e.resumen, ctx),
        usos: fillTemplate(e.usos, ctx),
        coste: fillTemplate(e.coste, ctx),
        conditionMet: conditionMet(e.condicion, equipment),
      });
    }
  };
  for (const b of actions.basics?.acciones || []) entries.push({ ...b, origin: "Regla básica", basic: true, conditionMet: true });
  if (charClass) push(classActions?.acciones, charClass.nombre, level);
  if (subclass) push(subclass.acciones, subclass.nombre, level);
  if (species) {
    // Lineage-specific entries: only the chosen lineage's, or all of them as options while
    // none is chosen. The draconic ancestry fills in the breath weapon's damage type.
    const lineage = species.linajes?.lista.find((l) => l.slug === id.lineageSlug) || null;
    const speciesActions = (actions.species?.[species.slug] || [])
      .filter((e) => !e.linaje || !lineage || e.linaje === lineage.slug)
      .map((e) => {
        let out = e;
        if (e.linaje && !lineage) {
          const option = species.linajes?.lista.find((l) => l.slug === e.linaje);
          out = { ...out, condicion: `solo ${option?.nombre ?? e.linaje}` };
        }
        if (lineage?.tipoDano && out.resumen) {
          out = { ...out, resumen: out.resumen.replace("del daño de tu linaje", `de daño de ${lineage.tipoDano}`) };
        }
        return out;
      });
    push(speciesActions, species.nombre, level);
  }
  for (const slug of character.traits?.featSlugs || []) {
    const feat = srd.feats?.[slug];
    if (feat) push(actions.feats?.[slug], `Dote: ${feat.nombre}`, level);
  }

  // --- Attacks per Attack action (Extra Attack and similar) ---
  const attacksPerAction = Math.max(
    1,
    // Entries gated by a choice the sheet doesn't record (e.g. a warlock invocation) are
    // listed as options instead of changing the count.
    ...entries.filter((e) => e.tipo === "ataque" && e.ataques && !e.condicion).map((e) => Number(e.ataques) || 1)
  );

  // --- Weapons ---
  const weaponMastery = hasFeature("maestria-con-armas");
  // Martial Arts only applies without armor and shield.
  const martialArts =
    hasFeature("artes-marciales") && !equipment.equippedArmor && !equipment.equippedShield;
  const martialDie = martialArts ? MARTIAL_ARTS_DIE.find(([lvl]) => level >= lvl)[1] : null;
  const faces = (die) => Number(String(die).split("d")[1]) || 0;
  const archery = (character.traits?.featSlugs || []).includes("tiro-con-arco");
  const catalog = srd.equipment?.armas || [];
  const attacks = [];
  for (const owned of equipment.weapons || []) {
    const w = catalog.find((x) => x.slug === owned.slug);
    if (!w) continue;
    const ranged = isRanged(w);
    // Monk weapons: simple melee, or martial melee with the light property.
    const monkWeapon = martialArts && !ranged && (w.categoria === "sencilla" || isLight(w));
    const ability =
      ranged ? "DES" : isFinesse(w) || monkWeapon ? (mods.DES > mods.FUE ? "DES" : "FUE") : "FUE";
    const magic = Number(owned.bonoMagico) || 0;
    const proficient = isProficient(w, charClass?.armas);
    const mod = mods[ability];
    const versatile = (w.propiedades || []).map((p) => p.match(/^Versátil \((\w+)\)/)?.[1]).find(Boolean);
    const dmgBonus = mod + magic;
    const fmt = (die) => `${die}${dmgBonus ? ` ${dmgBonus > 0 ? "+" : "−"} ${Math.abs(dmgBonus)}` : ""}`;
    attacks.push({
      id: owned.id,
      nombre: magic ? `${w.nombre} +${magic}` : w.nombre,
      ability,
      toHit: withSign(mod + (proficient ? prof : 0) + magic + (archery && ranged ? 2 : 0)),
      damage: fmt(
        monkWeapon && faces(martialDie) > faces(w.daño?.dado) ? martialDie : w.daño?.dado || "1"
      ),
      versatileDamage: versatile ? fmt(versatile) : null,
      damageType: w.daño?.tipo || "",
      range: weaponRange(w),
      properties: w.propiedades || [],
      light: isLight(w),
      proficient,
      mastery: weaponMastery && w.maestria ? w.maestria : null,
      masteryText: weaponMastery && w.maestria ? actions.basics?.maestrias?.[w.maestria] ?? null : null,
    });
  }

  // Unarmed strike: always available (Monk Martial Arts improves it).
  const unarmedDie = martialDie;
  const unarmedAbility = martialArts && mods.DES > mods.FUE ? "DES" : "FUE";
  const unarmedMod = mods[unarmedAbility];
  attacks.push({
    id: "unarmed",
    nombre: "Ataque sin armas",
    ability: unarmedAbility,
    toHit: withSign(unarmedMod + prof),
    damage: unarmedDie
      ? `${unarmedDie}${unarmedMod ? ` ${unarmedMod > 0 ? "+" : "−"} ${Math.abs(unarmedMod)}` : ""}`
      : String(Math.max(0, 1 + unarmedMod)),
    damageType: "contundente",
    range: "1,5 m",
    properties: ["También: agarre o empujón (salvación FUE/DES CD " + (8 + prof + mods.FUE) + ")"],
    light: false,
    proficient: true,
    mastery: null,
  });

  // Two light weapons → bonus-action extra attack (property "ligera").
  const lightWeapons = attacks.filter((a) => a.light).length;
  if (lightWeapons >= 2 && actions.basics?.ligera) {
    const nick = attacks.some((a) => a.light && a.mastery === "Mellar");
    const light = actions.basics.ligera;
    entries.push({
      ...light,
      tipo: nick ? "ataque" : light.tipo,
      resumen: nick ? `${light.resumen} Con la maestría Mellar lo haces dentro de la acción de Atacar (1/turno).` : light.resumen,
      origin: nick ? "Propiedad ligera + Mellar" : "Propiedad ligera",
      conditionMet: true,
    });
  }

  // --- Movement ---
  const baseSpeed = derived.speed;
  // Only add bonuses that always apply or whose condition the sheet can check (armor);
  // situational ones ("primer turno"…) are listed but not added to the total.
  const speedBonuses = entries.filter(
    (e) =>
      e.tipo === "movimiento" &&
      e.velocidad &&
      (!e.condicion || (/sin armadura/i.test(e.condicion) && e.conditionMet))
  );
  const speed = baseSpeed + speedBonuses.reduce((s, e) => s + Number(e.velocidad || 0), 0);

  // --- Spells: cantrips + prepared, grouped by casting time ---
  // Species cantrips join them; the species' leveled spells are already listed as
  // once-per-long-rest actions (src/data/srd/acciones/especies.json).
  const byId = new Map(spells.map((s) => [s.id, s]));
  const prepared = new Set(character.spells?.prepared || []);
  const usable = [
    ...(character.spells?.known || []).filter((sid) => byId.get(sid)?.nivel === 0),
    ...(derived.speciesSpells || []).map((c) => c.id).filter((sid) => byId.get(sid)?.nivel === 0),
    ...prepared,
  ];
  const spellGroups = { accion: [], adicional: [], reaccion: [], otros: [] };
  for (const sid of new Set(usable)) {
    const s = byId.get(sid);
    if (!s) continue;
    spellGroups[spellSlot(s.tiempo) ?? "otros"].push(s);
  }
  for (const list of Object.values(spellGroups)) list.sort((a, b) => a.nivel - b.nivel || a.nombre.localeCompare(b.nombre));

  // --- Group by slot ---
  const groups = Object.fromEntries(TURN_SLOTS.map((s) => [s.key, []]));
  const attackOptions = [];
  for (const e of entries) {
    if (e.tipo === "ataque") {
      if (!e.ataques || e.condicion) attackOptions.push(e);
    } else if (groups[e.tipo]) groups[e.tipo].push(e);
  }
  // Class/species entries first, basic rules last.
  for (const list of Object.values(groups)) list.sort((a, b) => Number(!!a.basic) - Number(!!b.basic));

  return {
    speed: { base: baseSpeed, total: speed, dash: speed * 2, bonuses: speedBonuses },
    attacksPerAction,
    attacks,
    attackOptions,
    groups,
    spells: spellGroups,
    caster: derived.caster,
    subclass,
  };
}
