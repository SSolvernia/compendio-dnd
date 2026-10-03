"use client";

import { useMemo } from "react";
import { buildSpellDiagram, describeArea, formatFeet } from "@/lib/spellArea";

const TOKEN = {
  caster: { color: "#3b82f6", label: "Lanzador" },
  ally: { color: "#22c55e", label: "Aliado" },
  enemy: { color: "#ef4444", label: "Enemigo" },
};

const AREA_COLOR = "#d8b15a"; // gold: never clashes with the token colors
const CELL_PX_MAX = 36;

// Where the area sits relative to the caster, for the caption.
function placement(spell, diagram, unidad) {
  const forma = spell.area?.forma;
  if (diagram.rangeKind === "self") {
    if (forma === "cono" || forma === "linea") return "que sale de ti";
    if (forma === "cubo") return "adyacente a ti";
    return "a tu alrededor";
  }
  if (diagram.rangeKind === "touch") return spell.area ? "desde lo que tocas" : "";
  return `a ${spell.alcance[unidad]} o menos`;
}

function caption(spell, diagram, unidad) {
  if (spell.area) return `${describeArea(spell.area, unidad)} ${placement(spell, diagram, unidad)}`;
  if (diagram.rangeKind === "touch") return "Un objetivo que tocas";
  return `Objetivo ${placement(spell, diagram, unidad)}`;
}

// Grid lines of one section as a single path.
function gridPath({ x, y, w, h }) {
  let d = "";
  for (let i = 0; i <= w; i++) d += `M${x + i} ${y}v${h}`;
  for (let j = 0; j <= h; j++) d += `M${x} ${y + j}h${w}`;
  return d;
}

// Zig-zag line that marks the range break.
function breakPath(x, y, h) {
  let d = `M${x} ${y}`;
  for (let j = 0; j < h; j++) d += `l0.25 0.5l-0.25 0.5`;
  return d;
}

function Outline({ outline }) {
  const common = {
    fill: "none",
    stroke: AREA_COLOR,
    strokeWidth: 1.75,
    vectorEffect: "non-scaling-stroke",
  };
  if (outline.type === "circle") return <circle cx={outline.cx} cy={outline.cy} r={outline.r} {...common} />;
  if (outline.type === "rect")
    return (
      <rect
        x={outline.x}
        y={outline.y}
        width={outline.w}
        height={outline.h}
        rx={outline.r || 0}
        {...common}
      />
    );
  return <path d={outline.d} strokeLinejoin="round" {...common} />;
}

// Text with a dark halo so it reads over the grid and the area.
function Label({ x, y, size, anchor = "middle", children }) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      textAnchor={anchor}
      fill="#ece4d2"
      stroke="#0b0a12"
      strokeWidth={size * 0.28}
      strokeLinejoin="round"
      paintOrder="stroke"
      style={{ fontFamily: "var(--font-body)", fontWeight: 600 }}
    >
      {children}
    </text>
  );
}

export default function SpellAreaDiagram({ spell, unidad }) {
  const diagram = useMemo(() => buildSpellDiagram(spell), [spell]);
  if (!diagram) return null;

  const { minX, minY, width, height, scale } = diagram;
  const fontSize = Math.max(0.4, width / 24);
  const tokenR = Math.min(0.48, Math.max(0.34, width / 60));
  // Room above the grid for the range label.
  const top = diagram.rangeLine ? minY - Math.max(0, fontSize * 0.85 - 0.5) : minY;
  const text = caption(spell, diagram, unidad);
  const kinds = [...new Set(diagram.tokens.map((t) => t.kind))];
  const sizeText = spell.area ? formatFeet(spell.area.tamano, unidad) : null;
  const cellsPath = diagram.cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("");

  return (
    <figure className="mt-5">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="font-display text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-gold-dim">
          Área y alcance
        </span>
        <span className="text-sm text-parch">{text}</span>
      </figcaption>

      <div className="rounded-xl border border-line bg-ink-2/80 p-2 sm:p-3">
        <svg
          viewBox={`${minX} ${top} ${width} ${height + minY - top}`}
          role="img"
          aria-label={`${text}. Cada casilla equivale a ${formatFeet(scale, unidad)}.`}
          className="mx-auto block h-auto max-h-[24rem] w-full"
          style={{ maxWidth: Math.min(width * CELL_PX_MAX, 480) }}
        >
          {/* Grid */}
          {diagram.sections.map((s) => (
            <g key={s.x}>
              <rect x={s.x} y={s.y} width={s.w} height={s.h} fill="#16121f" />
              <path
                d={gridPath(s)}
                stroke="#2c2440"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
            </g>
          ))}

          {/* Range break */}
          {diagram.gap ? (
            <g stroke="#9a7d3e" strokeWidth={1.25} fill="none" opacity={0.7}>
              <path d={breakPath(diagram.gap.x + 0.3, minY, height)} vectorEffect="non-scaling-stroke" />
              <path
                d={breakPath(diagram.gap.x + diagram.gap.w - 0.55, minY, height)}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ) : null}

          {/* Area */}
          {cellsPath ? <path d={cellsPath} fill={AREA_COLOR} fillOpacity={0.26} /> : null}
          {diagram.outline ? <Outline outline={diagram.outline} /> : null}

          {/* Radius (sphere, cylinder, emanation) */}
          {diagram.radius ? (
            <g>
              <line
                x1={diagram.radius.x1}
                y1={diagram.radius.y1}
                x2={diagram.radius.x2}
                y2={diagram.radius.y2}
                stroke={AREA_COLOR}
                strokeWidth={1.25}
                strokeDasharray="4 3"
                vectorEffect="non-scaling-stroke"
              />
              <Label
                x={(diagram.radius.x1 + diagram.radius.x2) / 2}
                y={diagram.radius.y1 - fontSize * 0.35}
                size={fontSize}
              >
                {sizeText}
              </Label>
            </g>
          ) : null}

          {/* Length / side (cone, line, cube) */}
          {diagram.sizeLabel ? (
            <Label x={diagram.sizeLabel.x} y={diagram.sizeLabel.y + fontSize * 0.85} size={fontSize} anchor="end">
              {sizeText}
            </Label>
          ) : null}

          {/* Range: dimension line from the caster to the point of origin / target */}
          {diagram.rangeLine ? (
            <g>
              <path
                d={`M${diagram.rangeLine.x1} ${diagram.rangeLine.y1 - 0.4}V${diagram.rangeLine.y}H${diagram.rangeLine.x2}V${diagram.rangeLine.y2 - 0.6}`}
                fill="none"
                stroke="#9a7d3e"
                strokeWidth={1.25}
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={`M${diagram.rangeLine.x2} ${diagram.rangeLine.y2 - 0.38}l-0.16 -0.28h0.32z`}
                fill="#9a7d3e"
              />
              <Label
                x={(diagram.rangeLine.x1 + diagram.rangeLine.x2) / 2}
                y={diagram.rangeLine.y - fontSize * 0.25}
                size={fontSize}
              >
                {spell.alcance[unidad]}
              </Label>
            </g>
          ) : null}

          {/* Point of origin */}
          {diagram.origin ? (
            <path
              d={`M${diagram.origin.x} ${diagram.origin.y - 0.18}l0.18 0.18l-0.18 0.18l-0.18 -0.18z`}
              fill="#e7cd8f"
              stroke="#0b0a12"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}

          {/* Creatures */}
          {diagram.tokens.map((t, i) => (
            <circle
              key={i}
              cx={t.x}
              cy={t.y}
              r={tokenR}
              fill={TOKEN[t.kind].color}
              stroke="#ece4d2"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>

        {/* Legend */}
        <ul className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-parch-dim">
          {kinds.map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-parch/70"
                style={{ background: TOKEN[k].color }}
              />
              {TOKEN[k].label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 border border-line bg-panel" />
            1 casilla = {formatFeet(scale, unidad)}
          </li>
        </ul>
      </div>
    </figure>
  );
}
