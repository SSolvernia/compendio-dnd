#!/usr/bin/env node
// Derives the structured area of effect of each spell from its description and writes it
// into src/data/spells.json as `area` (all sizes in feet; the metric view converts at render).
//
//   area: { forma: "cono"|"cubo"|"esfera"|"cilindro"|"emanacion"|"linea",
//           tamano: number,   // cone/line length, cube side, sphere/cylinder radius, emanation distance
//           ancho?: number,   // line width
//           alto?: number,    // cylinder height
//           muro?: true }     // a straight wall drawn as a line
//         | null              // no area (single target, self, walls, etc.)
//
// Shapes follow the SRD 5.2.1 glossary ("Área de efecto"). The parser only reads the first
// shape mention in the description; OVERRIDES fixes the cases it gets wrong or misses.
// Idempotent: rerunning overwrites `area` and the known data fixes with the same values.
//
// Usage:  node scripts/derive-spell-areas.mjs [--dry]

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SPELLS = resolve(ROOT, "src/data/spells.json");
const DRY = process.argv.includes("--dry");

// Manual areas, keyed by spell id. `null` means "explicitly no area".
const OVERRIDES = {
  // The description had "1.16 pies de ancho" (bad conversion); SRD: 30 m x 1,5 m.
  relampago: { forma: "linea", tamano: 100, ancho: 5 },
  // "Esfera de fuego de 5 pies de diámetro": it is an object, the burst is "a 5 pies o menos".
  "esfera-de-llamas": null,
  // Matches mention a shape that is not the spell's area of effect.
  "glifo-custodio": { forma: "esfera", tamano: 20 },
  simbolo: { forma: "esfera", tamano: 60 },
  "fabricar": null,
  "creacion": null,
  "festin-de-heroes": null,
  "mansion-magnifica-de-mordenkainen": null,
  // The sphere is centered on the creature hit by the attack, not on the caster.
  "flecha-de-relampago": null,
  // Spells with an area the parser does not catch.
  "palabra-de-resplandor": { forma: "emanacion", tamano: 5 },
  "brazos-de-hadar": { forma: "emanacion", tamano: 10 },
  "nube-apestosa": { forma: "esfera", tamano: 20 },
  "nube-de-dagas": { forma: "cubo", tamano: 5 },
  "aura-de-vitalidad": { forma: "emanacion", tamano: 30 },
  "aura-de-pureza": { forma: "emanacion", tamano: 30 },
  "aura-de-vida": { forma: "emanacion", tamano: 30 },
  "nube-aniquiladora": { forma: "esfera", tamano: 20 },
  "ola-destructora": { forma: "emanacion", tamano: 30 },
  "circulo-de-poder": { forma: "emanacion", tamano: 30 },
  "circulo-de-muerte": { forma: "esfera", tamano: 60 },
  "aura-sagrada": { forma: "emanacion", tamano: 30 },
  "manto-del-cruzado": { forma: "emanacion", tamano: 30 },
  "conjurar-celestial": { forma: "cilindro", tamano: 10, alto: 40 },
  "controlar-agua": { forma: "cubo", tamano: 100 },
  // Ground-level circles: a cylinder without a stated height.
  "terremoto": { forma: "cilindro", tamano: 100 },
  "tormenta-de-la-venganza": { forma: "cilindro", tamano: 300 },
  "consagrar": { forma: "esfera", tamano: 60 },
  // Straight walls, drawn as a line one square thick (the thinnest the grid can show).
  "muro-de-viento": { forma: "linea", tamano: 50, ancho: 5, muro: true },
  "muro-de-fuego": { forma: "linea", tamano: 60, ancho: 5, muro: true },
  "muro-de-espinas": { forma: "linea", tamano: 60, ancho: 5, muro: true },
  "muro-de-piedra": { forma: "linea", tamano: 100, ancho: 5, muro: true },
  "muro-de-hielo": { forma: "linea", tamano: 100, ancho: 5, muro: true },
  "muro-de-fuerza": { forma: "linea", tamano: 100, ancho: 5, muro: true },
  "muro-prismatico": { forma: "linea", tamano: 90, ancho: 5, muro: true },
};

// Known errors in the source data, fixed against the SRD text (ranges use the data's ×0.3).
const DATA_FIXES = {
  "hablar-con-los-muertos": { alcance: { imperial: "10 pies", metrico: "3 m" } },
  "guardian-de-la-fe": { alcance: { imperial: "30 pies", metrico: "9 m" } },
  "proyectar-imagen": { alcance: { imperial: "500 millas", metrico: "750 km" } },
};

const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
// Up to ~60 characters of filler without a sentence break ("esfera de gas nauseabundo y …").
const GAP = String.raw`[^.<;]{0,60}?`;

const PATTERNS = [
  {
    re: new RegExp(String.raw`\bcono${GAP}\bde ${NUM} pies`, "i"),
    build: (m) => ({ forma: "cono", tamano: num(m[1]) }),
  },
  {
    re: new RegExp(String.raw`\bl[ií]nea${GAP}\bde ${NUM} pies de largo y ${NUM} pies de ancho`, "i"),
    build: (m) => ({ forma: "linea", tamano: num(m[1]), ancho: num(m[2]) }),
  },
  {
    re: new RegExp(String.raw`\bl[ií]nea${GAP}\bde ${NUM} pies de ancho y ${NUM} pies de largo`, "i"),
    build: (m) => ({ forma: "linea", tamano: num(m[2]), ancho: num(m[1]) }),
  },
  {
    re: new RegExp(String.raw`\bcilindro${GAP}\bde ${NUM} pies de radio y ${NUM} pies de alt`, "i"),
    build: (m) => ({ forma: "cilindro", tamano: num(m[1]), alto: num(m[2]) }),
  },
  {
    re: new RegExp(String.raw`\bcilindro${GAP}\bde ${NUM} pies de alt\w* y ${NUM} pies de radio`, "i"),
    build: (m) => ({ forma: "cilindro", tamano: num(m[2]), alto: num(m[1]) }),
  },
  {
    re: new RegExp(String.raw`\besfera${GAP}\bde ${NUM} pies de radio`, "i"),
    build: (m) => ({ forma: "esfera", tamano: num(m[1]) }),
  },
  {
    re: new RegExp(String.raw`\besfera de radio de ${NUM} pies`, "i"),
    build: (m) => ({ forma: "esfera", tamano: num(m[1]) }),
  },
  {
    re: new RegExp(String.raw`\bcubo${GAP}\bde ${NUM} pies`, "i"),
    build: (m) => ({ forma: "cubo", tamano: num(m[1]) }),
  },
  {
    re: new RegExp(String.raw`\bemanaci[oó]n${GAP}\bde ${NUM} pies`, "i"),
    build: (m) => ({ forma: "emanacion", tamano: num(m[1]) }),
  },
];

const KEYWORDS = /\b(cono|cubo|esfera|cilindro|emanaci[oó]n|l[ií]nea de|radio)\b/i;

function num(s) {
  return Number(s.replace(",", "."));
}

// Serializes like the file's original format (Python json.dumps: one line, ", " and ": ").
function serialize(value) {
  if (Array.isArray(value)) return `[${value.map(serialize).join(", ")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${serialize(v)}`);
    return `{${entries.join(", ")}}`;
  }
  return JSON.stringify(value);
}

function plain(html) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

// Returns the earliest shape mention in the text (the spell's main area in practice).
function parseArea(text) {
  let best = null;
  for (const { re, build } of PATTERNS) {
    const m = re.exec(text);
    if (m && (!best || m.index < best.index)) best = { index: m.index, area: build(m) };
  }
  return best?.area ?? null;
}

const spells = JSON.parse(readFileSync(SPELLS, "utf8"));
const unmatched = [];
const counts = {};

for (const spell of spells) {
  const fix = DATA_FIXES[spell.id];
  if (fix) Object.assign(spell, fix);
  if (spell.id === "relampago") {
    spell.descripcion.imperial = spell.descripcion.imperial.replace("1.16 pies", "5 pies");
    spell.descripcion.metrico = spell.descripcion.metrico.replace("1.5 m", "1,5 m");
  }

  const text = plain(spell.descripcion.imperial);
  const area = spell.id in OVERRIDES ? OVERRIDES[spell.id] : parseArea(text);
  spell.area = area;
  if (area) counts[area.forma] = (counts[area.forma] || 0) + 1;
  else if (!(spell.id in OVERRIDES) && KEYWORDS.test(text)) unmatched.push(spell.id);
}

const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`✓ ${total} conjuros con área:`, counts);
console.log(`· ${unmatched.length} con palabras clave sin área (revisar a mano si hace falta):`);
console.log("  " + unmatched.join(", "));

if (!DRY) {
  writeFileSync(SPELLS, serialize(spells));
  console.log(`✓ Escrito ${SPELLS}`);
}
