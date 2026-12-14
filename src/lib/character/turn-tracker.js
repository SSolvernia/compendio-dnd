// Turn tracker: what has already been spent this turn (movement, action, bonus action,
// reaction and once-per-turn effects). Pure: no React. The options come from the
// deriveTurnActions() output; the state is a plain object that never touches the sheet.

// Exclusive slots: marking one option blocks the rest of that slot until it is unmarked
// or the turn is reset. "accion2" is the extra action granted by Acción súbita.
export const TRACKED_SLOTS = ["accion", "accion2", "adicional", "reaccion"];

// Slots that cast spells on your own turn, for the one-spell-slot-per-turn rule
// (SRD 5.2.1, p. 115). Reactions usually happen on other turns, so they are left out.
const CASTING_SLOTS = ["accion", "adicional"];

const ONCE_PER_TURN = /\b1\/turno\b|1 vez por turno|una vez por turno|máx\. 1 por turno/i;
// Entries that carry out the Dash action ("Haces la acción de Correr…").
const DASHES = /acción de Correr/;
// Features that offer a choice of actions, split so only the Dash choice adds movement.
const CHOICES = {
  "accion-astuta": [
    ["Correr", true],
    ["Destrabarte", false],
    ["Esconderte", false],
  ],
};

export function emptyTurn() {
  return {
    picks: { accion: null, accion2: null, adicional: null, reaccion: null },
    attacks: { accion: 0, accion2: 0 },
    moved: 0,
    free: {},
  };
}

export const turnStarted = (state) =>
  state.moved > 0 || TRACKED_SLOTS.some((s) => state.picks[s]) || Object.keys(state.free).length > 0;

const basicOption = (e) => ({
  key: `b:${e.slug}`,
  label: e.nombre,
  short: e.corto || e.nombre,
  icon: e.slug,
  dash: e.slug === "correr",
  magic: e.slug === "magia",
  attack: e.slug === "atacar",
});

const featureOption = (e) => ({
  key: `f:${e.origin}:${e.nombre}`,
  label: e.nombre,
  short: e.nombre,
  origin: e.origin,
  icon: "rasgo",
  dash: DASHES.test(e.resumen || ""),
  blockedByCondition: e.conditionMet === false,
});

const spellOption = (s) => ({
  key: `s:${s.id}`,
  label: s.nombre,
  short: s.nombre,
  icon: "magia",
  spellLevel: s.nivel,
  magic: true,
});

/**
 * Options per slot, from deriveTurnActions() output.
 * Returns { accion, accion2, adicional, reaccion } as { features, basics, spells } lists,
 * plus `free`: the once-per-turn checks (free object interaction and "1/turno" effects).
 */
export function trackerOptions(turn) {
  const split = (slotKey) => {
    const list = turn.groups[slotKey] || [];
    return {
      features: list
        .filter((e) => !e.basic)
        .flatMap((e) => {
          const option = featureOption(e);
          const choices = CHOICES[e.rasgo];
          if (!choices) return [option];
          return choices.map(([what, dash]) => ({
            ...option,
            key: `${option.key}:${what}`,
            label: `${e.nombre}: ${what}`,
            short: `${e.nombre}: ${what}`,
            dash,
          }));
        }),
      basics: list.filter((e) => e.basic).map(basicOption),
      spells: (turn.spells[slotKey] || []).map(spellOption),
    };
  };
  const accion = split("accion");
  // Acción súbita: one more action, but not the Magic action.
  const accion2 = { features: accion.features, basics: accion.basics.filter((o) => !o.magic), spells: [] };

  const free = [];
  const interact = (turn.groups.turno || []).find((e) => e.basic && e.slug === "interactuar");
  if (interact) free.push({ key: "b:interactuar", label: "Interacción gratis con un objeto", icon: "interactuar" });
  // "Al atacar" options limited to once per turn (Destructor de hordas…) join them.
  for (const e of [...(turn.groups.turno || []), ...(turn.attackOptions || [])]) {
    if (e.basic) continue;
    const surge = e.rasgo === "accion-subita";
    if (!surge && !ONCE_PER_TURN.test(e.usos || "") && !ONCE_PER_TURN.test(e.resumen || "")) continue;
    free.push({ ...featureOption(e), surge });
  }
  // Same feature at two level bands (e.g. Acción súbita 2–16 / 17+) never both apply,
  // but keys must stay unique.
  const seen = new Set();
  return {
    accion,
    accion2,
    adicional: split("adicional"),
    reaccion: split("reaccion"),
    free: free.filter((o) => !seen.has(o.key) && seen.add(o.key)),
  };
}

// Has another casting slot already spent a spell slot this turn?
function spellSlotSpentElsewhere(state, slot) {
  return CASTING_SLOTS.some((s) => s !== slot && (state.picks[s]?.spellLevel ?? 0) >= 1);
}

// Why an option can't be marked right now, or null when it can.
export function blockReason(state, slot, option) {
  const picked = state.picks[slot];
  if (picked) return picked.key === option.key ? null : "taken";
  if (CASTING_SLOTS.includes(slot) && (option.spellLevel ?? 0) >= 1 && spellSlotSpentElsewhere(state, slot)) {
    return "spell-slot";
  }
  return null;
}

// Marks an option, or unmarks it when it is the one already marked. Blocked → no change.
export function togglePick(state, slot, option) {
  const picked = state.picks[slot];
  if (picked?.key === option.key) {
    return {
      ...state,
      picks: { ...state.picks, [slot]: null },
      attacks: slot in state.attacks ? { ...state.attacks, [slot]: 0 } : state.attacks,
    };
  }
  if (blockReason(state, slot, option)) return state;
  const { key, label, dash = false, attack = false, spellLevel = null } = option;
  return { ...state, picks: { ...state.picks, [slot]: { key, label, dash, attack, spellLevel } } };
}

// Once-per-turn checks. Unmarking Acción súbita also clears the extra action.
export function toggleFree(state, option) {
  const free = { ...state.free };
  let picks = state.picks;
  let attacks = state.attacks;
  if (free[option.key]) {
    delete free[option.key];
    if (option.surge) {
      picks = { ...picks, accion2: null };
      attacks = { ...attacks, accion2: 0 };
    }
  } else {
    free[option.key] = { label: option.label, surge: !!option.surge };
  }
  return { ...state, free, picks, attacks };
}

export const surgeActive = (state) => Object.values(state.free).some((f) => f.surge);

// Movement allowed this turn: speed, plus speed again for every Dash.
export function movementCap(state, speed) {
  const dashes = TRACKED_SLOTS.filter((s) => s !== "reaccion" && state.picks[s]?.dash).length;
  return speed * (1 + dashes);
}

// Adds (or takes back) metres, within 0 and the cap.
export function moveBy(state, metres, cap) {
  const moved = Math.min(cap, Math.max(0, Math.round((state.moved + metres) * 10) / 10));
  return moved === state.moved ? state : { ...state, moved };
}

// Attacks made with an Attack action (Extra Attack and similar give more than one).
export function setAttacks(state, slot, count, max) {
  return { ...state, attacks: { ...state.attacks, [slot]: Math.min(max, Math.max(0, count)) } };
}
