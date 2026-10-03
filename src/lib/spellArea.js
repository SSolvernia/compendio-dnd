// Geometry for the spell area/range diagram, in grid cells (1 cell = 5 ft by default).
//
// World coordinates: the caster occupies the cell [0,1]x[0,1]; +x points toward the target.
// A cell counts as part of the area when its center lies inside the shape (one rule for every
// shape), and the exact shape outline is drawn on top so the approximation stays visible.
// Points of origin follow the SRD 5.2.1 glossary: cones/lines start at the edge of the
// caster's space, spheres/cylinders at a grid intersection, cubes on a face, and emanations
// extend from the caster's space in every direction.

const FEET_PER_CELL = 5;
const MAX_AREA_CELLS = 24; // above this, a cell represents more feet
const SCALE_STEPS = [5, 10, 15, 20, 25, 50, 100];
const MAX_REAL_RANGE_CELLS = 12; // longer ranges are drawn with a break
const MAX_REAL_WIDTH = 26;
const GAP_CELLS = 2; // visual width of the range break
const EPS = 1e-6;
const FEET_PER_MILE = 5280;

export function parseRange(alcanceImperial = "") {
  const text = alcanceImperial.toLowerCase();
  if (text.startsWith("lanzador")) return { kind: "self" };
  if (text.startsWith("toque")) return { kind: "touch", feet: FEET_PER_CELL };
  const miles = text.match(/^([\d.,]+)\s*millas?/);
  if (miles) return { kind: "feet", feet: Number(miles[1].replace(",", ".")) * FEET_PER_MILE };
  const feet = text.match(/^([\d.,]+)\s*pies/);
  if (feet) return { kind: "feet", feet: Number(feet[1].replace(",", ".")) };
  return { kind: "none" };
}

// "15 pies" / "4,5 m" (the data converts with ×0.3: 30 pies -> 9 m).
export function formatFeet(feet, unidad) {
  if (unidad === "metrico") {
    const m = Math.round(feet * 0.3 * 10) / 10;
    return `${String(m).replace(".", ",")} m`;
  }
  return `${feet} pies`;
}

// Hostile spells put enemies (red) in the area; the rest put allies (green).
export function isHostile(spell) {
  return Boolean(
    spell.salvacion || spell.requiereAtaque || /\bde daño\b/i.test(spell.descripcion?.imperial || "")
  );
}

// Human-readable summary of the area, e.g. "Esfera de 20 pies de radio".
export function describeArea(area, unidad) {
  const size = formatFeet(area.tamano, unidad);
  switch (area.forma) {
    case "cono":
      return `Cono de ${size}`;
    case "cubo":
      return `Cubo de ${size} de lado`;
    case "esfera":
      return `Esfera de ${size} de radio`;
    case "cilindro":
      return area.alto
        ? `Cilindro de ${size} de radio y ${formatFeet(area.alto, unidad)} de alto`
        : `Círculo de ${size} de radio`;
    case "emanacion":
      return `Emanación de ${size}`;
    case "linea":
      return area.muro
        ? `Muro recto de ${size} de largo`
        : `Línea de ${size} de largo y ${formatFeet(area.ancho, unidad)} de ancho`;
    default:
      return "";
  }
}

// Feet per cell so the area fits in MAX_AREA_CELLS.
function pickScale(area) {
  const extent = {
    cono: area.tamano,
    linea: area.tamano,
    cubo: area.tamano,
    esfera: area.tamano * 2,
    cilindro: area.tamano * 2,
    emanacion: area.tamano * 2 + FEET_PER_CELL,
  }[area.forma];
  return SCALE_STEPS.find((s) => extent / s <= MAX_AREA_CELLS) ?? SCALE_STEPS.at(-1);
}

// Builds the shape in world coordinates: inside test + outline + bounds + label anchors
// (sizeLabel is the bottom-right corner; the label goes just below it).
// `origin` is the point of origin, except for emanations, where it is the top-left corner
// of the cell (creature) the emanation extends from.
function buildShape(area, scale, origin) {
  const size = area.tamano / scale;
  const { x: ox, y: oy } = origin;

  switch (area.forma) {
    case "cono":
      return {
        inside: (x, y) => x - ox > 0 && x - ox <= size + EPS && Math.abs(y - oy) <= (x - ox) / 2 + EPS,
        outline: { type: "path", d: `M${ox} ${oy}L${ox + size} ${oy - size / 2}L${ox + size} ${oy + size / 2}Z` },
        bounds: [ox, oy - size / 2, ox + size, oy + size / 2],
        sizeLabel: { x: ox + size, y: oy + size / 2 },
      };
    case "linea": {
      const half = (area.ancho || FEET_PER_CELL) / scale / 2;
      return {
        inside: (x, y) => x - ox > 0 && x - ox <= size + EPS && Math.abs(y - oy) < half + EPS,
        outline: { type: "rect", x: ox, y: oy - half, w: size, h: half * 2 },
        bounds: [ox, oy - half, ox + size, oy + half],
        sizeLabel: { x: ox + size, y: oy + half },
      };
    }
    case "cubo": {
      // Origin on the near face; the cube extends away from the caster, centered on its row.
      const top = Math.floor(oy) - Math.floor((size - 1) / 2);
      return {
        inside: (x, y) => x > ox && x < ox + size && y > top && y < top + size,
        outline: { type: "rect", x: ox, y: top, w: size, h: size },
        bounds: [ox, top, ox + size, top + size],
        sizeLabel: { x: ox + size, y: top + size },
      };
    }
    case "emanacion": {
      const dist = (x, y) =>
        Math.hypot(Math.max(ox - x, 0, x - (ox + 1)), Math.max(oy - y, 0, y - (oy + 1)));
      return {
        inside: (x, y) => dist(x, y) <= size + EPS && !(x > ox && x < ox + 1 && y > oy && y < oy + 1),
        outline: { type: "rect", x: ox - size, y: oy - size, w: 1 + 2 * size, h: 1 + 2 * size, r: size },
        bounds: [ox - size, oy - size, ox + 1 + size, oy + 1 + size],
        radius: { x1: ox + 1, y1: oy + 0.5, x2: ox + 1 + size, y2: oy + 0.5 },
      };
    }
    default: // esfera, cilindro (top-down view)
      return {
        inside: (x, y) => (x - ox) ** 2 + (y - oy) ** 2 <= size ** 2 + EPS,
        outline: { type: "circle", cx: ox, cy: oy, r: size },
        bounds: [ox - size, oy - size, ox + size, oy + size],
        radius: { x1: ox, y1: oy, x2: ox + size, y2: oy },
      };
  }
}

// Farthest-point sampling: spreads `count` tokens over the cells, away from `seeds`.
function spreadTokens(cells, seeds, count) {
  const chosen = [];
  const anchors = [...seeds];
  for (let i = 0; i < count && cells.length > chosen.length; i++) {
    let best = null;
    let bestDist = -1;
    for (const [x, y] of cells) {
      if (chosen.some((c) => c[0] === x && c[1] === y)) continue;
      const d = Math.min(...anchors.map(([ax, ay]) => Math.hypot(x + 0.5 - ax, y + 0.5 - ay)));
      if (d > bestDist + EPS) {
        best = [x, y];
        bestDist = d;
      }
    }
    if (!best) break;
    chosen.push(best);
    anchors.push([best[0] + 0.5, best[1] + 0.5]);
  }
  return chosen;
}

const ROUND_SHAPES = new Set(["esfera", "cilindro", "emanacion"]);

/**
 * Builds the diagram model for a spell, or null when there is nothing to draw
 * (self spells without an area, special/sight/unlimited ranges).
 *
 * Coordinates are in cells and already laid out: long ranges are compressed into a
 * fixed-width break between the caster and the target/area.
 */
export function buildSpellDiagram(spell) {
  const range = parseRange(spell.alcance?.imperial);
  const area = spell.area;
  if (range.kind === "none" || (range.kind === "self" && !area)) return null;

  const hostile = isHostile(spell);
  const scale = area ? pickScale(area) : FEET_PER_CELL;
  const fromCaster = range.kind === "self";
  const R = fromCaster ? 0 : Math.max(1, Math.round(range.feet / scale));

  // Shape and point of origin (world coordinates, caster cell = [0,1]x[0,1]).
  let shape = null;
  let origin; // point the range is measured to (null when the area starts at the caster)
  if (area && fromCaster) {
    if (ROUND_SHAPES.has(area.forma)) {
      // Centered on the caster: on the grid this is an emanation from their space.
      shape = buildShape({ ...area, forma: "emanacion" }, scale, { x: 0, y: 0 });
    } else {
      const evenLine = area.forma === "linea" && ((area.ancho || FEET_PER_CELL) / scale) % 2 === 0;
      shape = buildShape(area, scale, { x: 1, y: evenLine ? 1 : 0.5 });
    }
    origin = null;
  } else if (area) {
    origin =
      area.forma === "emanacion"
        ? { x: R + 0.5, y: 0.5 } // around a creature R cells away
        : { x: 1 + R, y: ROUND_SHAPES.has(area.forma) ? 1 : 0.5 }; // intersection / face
    shape = buildShape(
      area,
      scale,
      area.forma === "emanacion" ? { x: R, y: 0 } : origin
    );
  } else {
    origin = { x: R + 0.5, y: 0.5 }; // single target R cells away
  }

  // Bounding box (cells) with a 1-cell margin.
  const [bx0, by0, bx1, by1] = shape ? shape.bounds : [R, 0, R + 1, 1];
  const minX = Math.min(0, Math.floor(bx0 + EPS)) - 1;
  const maxX = Math.max(1, Math.ceil(bx1 - EPS)) + 1;
  const minY = Math.min(0, Math.floor(by0 + EPS)) - 1;
  const maxY = Math.max(1, Math.ceil(by1 - EPS)) + 1;

  const cells = [];
  if (shape) {
    for (let x = minX; x < maxX; x++) {
      for (let y = minY; y < maxY; y++) {
        if (shape.inside(x + 0.5, y + 0.5)) cells.push([x, y]);
      }
    }
  }

  // Long ranges: [margin, caster, 1 cell] ~break~ [1 cell, target/area, margin].
  const cutStart = 2;
  const cutEnd = Math.floor(bx0 + EPS) - 1;
  const compress =
    !fromCaster &&
    cutEnd - cutStart > GAP_CELLS &&
    (R > MAX_REAL_RANGE_CELLS || maxX - minX > MAX_REAL_WIDTH);
  const shift = compress ? cutEnd - cutStart - GAP_CELLS : 0;
  const tx = (x) => (compress && x >= cutEnd - EPS ? x - shift : x);

  // Tokens: caster, creatures inside the area (or the single target) and, for hostile
  // areas, an ally just outside to show who is safe.
  const tokens = [{ kind: "caster", x: 0.5, y: 0.5 }];
  const inKind = hostile ? "enemy" : "ally";
  if (shape) {
    const inside = cells.filter(([x, y]) => !(x === 0 && y === 0));
    const count = inside.length < 4 ? 1 : inside.length < 12 ? 2 : 3;
    let picked;
    if (area.forma === "emanacion" && !fromCaster) {
      tokens.push({ kind: inKind, x: origin.x, y: origin.y });
      picked = spreadTokens(inside, [[origin.x, origin.y]], count - 1);
    } else if (!fromCaster && area.forma !== "cono" && area.forma !== "linea") {
      const center = { x: (bx0 + bx1) / 2, y: (by0 + by1) / 2 };
      const first = nearestCell(inside, center);
      picked = first ? [first, ...spreadTokens(inside, [[first[0] + 0.5, first[1] + 0.5]], count - 1)] : [];
    } else {
      picked = spreadTokens(inside, [[0.5, 0.5]], count);
    }
    for (const [x, y] of picked) tokens.push({ kind: inKind, x: x + 0.5, y: y + 0.5 });
    if (hostile) {
      const safe = safeCell(cells, shape.inside, minX, maxX, minY, maxY, compress ? cutEnd : minX);
      if (safe) tokens.push({ kind: "ally", x: safe[0] + 0.5, y: safe[1] + 0.5 });
    }
  } else {
    tokens.push({ kind: inKind, x: origin.x, y: origin.y });
  }

  return {
    scale,
    minX,
    minY,
    width: maxX - minX - shift,
    height: maxY - minY,
    sections: compress
      ? [
          { x: minX, y: minY, w: cutStart - minX, h: maxY - minY },
          { x: cutStart + GAP_CELLS, y: minY, w: maxX - cutEnd, h: maxY - minY },
        ]
      : [{ x: minX, y: minY, w: maxX - minX, h: maxY - minY }],
    gap: compress ? { x: cutStart, w: GAP_CELLS } : null,
    cells: cells.map(([x, y]) => [x - shift, y]),
    outline: shape ? shiftOutline(shape.outline, shift) : null,
    sizeLabel: shape?.sizeLabel ? { ...shape.sizeLabel, x: shape.sizeLabel.x - shift } : null,
    radius: shape?.radius
      ? { ...shape.radius, x1: shape.radius.x1 - shift, x2: shape.radius.x2 - shift }
      : null,
    origin: area && origin ? { x: tx(origin.x), y: origin.y } : null,
    // Dimension line in the top margin row, with drops to the caster and the origin/target.
    rangeLine:
      origin && range.kind === "feet"
        ? { x1: 0.5, y1: 0.5, x2: tx(origin.x), y2: origin.y, y: minY + 0.5 }
        : null,
    tokens: tokens.map((t) => ({ ...t, x: tx(t.x) })),
    hostile,
    rangeKind: range.kind,
  };
}

function nearestCell(cells, p) {
  let best = null;
  let bestDist = Infinity;
  for (const c of cells) {
    const d = Math.hypot(c[0] + 0.5 - p.x, c[1] + 0.5 - p.y);
    if (d < bestDist - EPS) {
      best = c;
      bestDist = d;
    }
  }
  return best;
}

// A cell just outside the area (8-neighbor of an area cell, not even partly covered by
// the shape), nearest to the caster.
function safeCell(cells, inside, minX, maxX, minY, maxY, fromX) {
  const inArea = new Set(cells.map(([x, y]) => `${x},${y}`));
  let best = null;
  let bestDist = Infinity;
  for (let x = Math.max(minX, fromX); x < maxX; x++) {
    for (let y = minY; y < maxY; y++) {
      if (inArea.has(`${x},${y}`) || (x === 0 && y === 0)) continue;
      let touches = false;
      for (let dx = -1; dx <= 1 && !touches; dx++) {
        for (let dy = -1; dy <= 1 && !touches; dy++) {
          touches = inArea.has(`${x + dx},${y + dy}`);
        }
      }
      if (!touches) continue;
      const corners = [[0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]];
      if (corners.some(([cx, cy]) => inside(x + cx, y + cy))) continue;
      if (Math.abs(x) <= 1 && Math.abs(y) <= 1) continue; // not glued to the caster
      const d = Math.hypot(x, y);
      if (d < bestDist - EPS) {
        best = [x, y];
        bestDist = d;
      }
    }
  }
  return best;
}

function shiftOutline(o, dx) {
  if (!dx) return o;
  if (o.type === "circle") return { ...o, cx: o.cx - dx };
  if (o.type === "rect") return { ...o, x: o.x - dx };
  return {
    ...o,
    d: o.d.replace(/([ML])([-\d.]+)/g, (_, cmd, x) => `${cmd}${Number(x) - dx}`),
  };
}
