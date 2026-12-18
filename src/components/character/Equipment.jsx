"use client";

import { useState } from "react";
import { newId } from "@/lib/character/schema";
import { normaliza } from "@/lib/dnd";
import { Section, Label, HelpTip } from "./ui";
import WeaponPicker from "./WeaponPicker";

// Coins as tokens: key, short name, full name, value in gold pieces, metal colours.
const COINS = [
  ["pc", "PC", "Cobre", 0.01, "#b87333", "#5c3418"],
  ["pp", "PP", "Plata", 0.1, "#d9dde3", "#6b7280"],
  ["pe", "PE", "Electro", 0.5, "#d7c98a", "#6f6532"],
  ["po", "PO", "Oro", 1, "#f0c75e", "#8a6417"],
  ["ppt", "PPT", "Platino", 10, "#e8f0f2", "#7d9aa3"],
];

// Backpack item kinds: an icon and a colour per kind. Stored on the item as `categoria`
// (Spanish data value); older items without it are classified by name at render time.
const KINDS = {
  aventura: { label: "Aventura", color: "#c9a25a", icon: "M7 9a5 5 0 0 1 10 0v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM9 9V7a3 3 0 0 1 6 0v2M9 14h6" },
  consumible: { label: "Consumible", color: "#d06a6a", icon: "M10 3h4M10 3v5l-4 7a4 4 0 0 0 3.5 6h5a4 4 0 0 0 3.5-6l-4-7V3M7.5 15h9" },
  herramienta: { label: "Herramienta", color: "#7fa7c9", icon: "M14 6l4 4M4 20l9-9M12 4l8 8-3 3-8-8zM4 20l2-2" },
  tesoro: { label: "Tesoro", color: "#9b7fd4", icon: "M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 5 3-5M12 9v11" },
  escrito: { label: "Escrito", color: "#c8b58a", icon: "M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7M7 4a2 2 0 0 0-2 2v1h4V6a2 2 0 0 0-2-2zM9 9h6M9 13h6M9 17h4" },
  otro: { label: "Otro", color: "#8f8a7a", icon: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" },
};

// Whole words (plural allowed), so "tesoro" is not "oro" and "divino" is not "vino".
// First match wins: a "mapa del tesoro" is a written item.
const words = (list) => new RegExp(`\\b(?:${list.join("|")})(?:s|es)?\\b`);
const KIND_WORDS = [
  ["escrito", words(["libro", "pergamino", "mapa", "carta", "diario", "nota", "tomo", "grimorio"])],
  ["consumible", words(["pocion", "racion", "comida", "aceite", "antidoto", "agua", "vino", "elixir", "flecha", "virote", "bala", "municion", "dardo", "vela", "antorcha"])],
  ["herramienta", words(["herramienta", "kit", "utiles", "instrumento", "laud", "flauta", "tambor", "ganzua", "martillo", "pala", "palanca", "catalejo", "lupa"])],
  ["tesoro", words(["gema", "joya", "anillo", "collar", "amuleto", "diamante", "rubi", "perla", "idolo", "corona", "estatuilla", "oro", "plata"])],
];

const guessKind = (name) => KIND_WORDS.find(([, re]) => re.test(normaliza(name)))?.[0] ?? "aventura";
const kindOf = (item) => (KINDS[item.categoria] ? item.categoria : guessKind(item.nombre || ""));

// One-tap additions for a fresh pack (generic adventuring gear).
const QUICK_ITEMS = ["Antorcha", "Raciones", "Cuerda (15 m)", "Poción de curación", "Saco de dormir", "Odre", "Yesquero"];

// `text-base` on phones: iOS zooms the page when a focused control is under 16px.
const FIELD =
  "rounded-lg border border-line bg-ink-2 px-3 py-2 text-base text-parch placeholder:text-parch-dim/60 outline-none transition focus:border-gold/60 focus:ring-1 focus:ring-gold/40 sm:text-sm";

function KindIcon({ kind, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={KINDS[kind].icon} />
    </svg>
  );
}

// Help text with an SRD armor's AC formula. `armor` is an equipo.json entry.
function armorHelp(armor) {
  if (!armor) return null;
  const ca = armor.ca || {};
  const rule =
    armor.tipo === "ligera"
      ? `CA ${ca.base} + tu modificador de Destreza completo`
      : armor.tipo === "media"
        ? `CA ${ca.base} + Destreza (máximo +2)`
        : `CA ${ca.base} fija (sin Destreza)`;
  const caveats = [
    armor.sigilo === "desventaja" ? "desventaja en Sigilo" : null,
    armor.fuerzaMinima ? `requiere Fuerza ${armor.fuerzaMinima}` : null,
  ].filter(Boolean);
  return `${armor.nombre} (${armor.tipo}): ${rule}.${caveats.length ? ` Ojo: ${caveats.join(" y ")}.` : ""}`;
}

// Inventory laid out like a game's: what you wear (armour and shield slots, AC), your
// weapons, a backpack grid of item tiles and a purse of coins.
export default function Equipment({ character, derived, srd, update, id }) {
  const eq = character.equipment;
  const armors = (srd.equipment?.armaduras || []).filter((a) => a.tipo !== "escudo");
  const shield = (srd.equipment?.armaduras || []).find((a) => a.tipo === "escudo");
  const armorData = eq.equippedArmor ? armors.find((a) => a.slug === eq.equippedArmor.slug) : null;

  const equipArmor = (slug) => {
    if (!slug) return update(["equipment", "equippedArmor"], null);
    const a = armors.find((x) => x.slug === slug);
    if (!a) return;
    update(["equipment", "equippedArmor"], {
      slug: a.slug,
      nombre: a.nombre,
      tipo: a.tipo,
      base: a.ca?.base ?? 10,
      bonoMagico: 0,
    });
  };

  const toggleShield = () => {
    if (eq.equippedShield) return update(["equipment", "equippedShield"], null);
    update(["equipment", "equippedShield"], {
      slug: shield?.slug ?? "escudo",
      nombre: shield?.nombre ?? "Escudo",
      bonus: shield?.ca?.bonus ?? 2,
      bonoMagico: 0,
    });
  };

  return (
    <Section id={id} title="Equipo" className="scroll-mt-16">
      {/* Equipado: armour and shield slots around the resulting AC */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-stretch gap-2">
        <div className="grid grid-cols-2 gap-2">
          <label
            className={`relative flex min-h-24 flex-col justify-between rounded-xl border p-2.5 transition ${
              eq.equippedArmor ? "border-gold/50 bg-gold/10" : "border-dashed border-line bg-ink-2/60"
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 ${eq.equippedArmor ? "text-gold-soft" : "text-parch-dim/60"}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 3 4 5v6l2 1v9h12v-9l2-1V5l-4-2-2 3h-4zM9 13h6" />
              </svg>
              <Label>Armadura</Label>
            </span>
            <span className={`mt-1 line-clamp-2 text-sm leading-tight ${eq.equippedArmor ? "text-parch" : "text-parch-dim"}`}>
              {eq.equippedArmor?.nombre ?? "Sin armadura"}
            </span>
            {armorData ? <span className="text-[0.7rem] text-parch-dim capitalize">{armorData.tipo}</span> : null}
            {/* The native select covers the slot: tapping anywhere opens the list. */}
            <select
              value={eq.equippedArmor?.slug || ""}
              onChange={(e) => equipArmor(e.target.value)}
              aria-label="Armadura equipada"
              className="absolute inset-0 cursor-pointer text-base opacity-0"
            >
              <option value="">Sin armadura</option>
              {armors.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.nombre} ({a.tipo})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={toggleShield}
            aria-pressed={!!eq.equippedShield}
            className={`flex min-h-24 flex-col justify-between rounded-xl border p-2.5 text-left transition ${
              eq.equippedShield
                ? "border-gold/50 bg-gold/10"
                : "border-dashed border-line bg-ink-2/60 hover:border-gold/40"
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 ${eq.equippedShield ? "text-gold-soft" : "text-parch-dim/60"}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z" />
              </svg>
              <Label>Escudo</Label>
            </span>
            <span className={`mt-1 text-sm leading-tight ${eq.equippedShield ? "text-parch" : "text-parch-dim"}`}>
              {eq.equippedShield ? "Embrazado" : "Sin escudo"}
            </span>
            <span className="text-[0.7rem] text-parch-dim">{eq.equippedShield ? "+2 CA · toca para quitar" : "Toca para embrazar"}</span>
          </button>
        </div>

        <HelpTip
          block
          align="center"
          text={
            armorData
              ? armorHelp(armorData)
              : "Sin armadura: 10 + Destreza (o la defensa sin armadura de tu clase, si es mayor)."
          }
        >
          <span className="flex h-full w-20 flex-col items-center justify-center rounded-xl border border-gold/40 bg-ink-2 px-1 text-center">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-gold-dim" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z" />
            </svg>
            <span className="font-display text-3xl leading-none font-bold text-gold-soft">{derived.ac}</span>
            <Label className="mt-1">CA</Label>
          </span>
        </HelpTip>
      </div>

      {/* Armas */}
      <div className="mt-5">
        <Label>Armas</Label>
        <WeaponPicker
          className="mt-1.5"
          weapons={eq.weapons}
          catalog={srd.equipment?.armas}
          onChange={(list) => update(["equipment", "weapons"], list)}
        />
      </div>

      <Backpack items={eq.items} capacity={derived.carryingCapacity} update={update} />

      <Purse coins={eq.coins} update={update} />
    </Section>
  );
}

function Backpack({ items, capacity, update }) {
  const [name, setName] = useState("");
  const [openId, setOpenId] = useState(null);
  const open = items.find((o) => o.id === openId) ?? null;
  const owned = new Set(items.map((o) => normaliza(o.nombre)));
  const quick = QUICK_ITEMS.filter((q) => !owned.has(normaliza(q)));
  const count = items.reduce((n, o) => n + (Number(o.cantidad) || 1), 0);

  const setItems = (list) => update(["equipment", "items"], list);
  const add = (raw) => {
    const nombre = raw.trim();
    if (!nombre) return;
    // The same name again stacks instead of adding a second tile.
    const same = items.find((o) => normaliza(o.nombre) === normaliza(nombre));
    if (same) {
      edit(same.id, "cantidad", (Number(same.cantidad) || 1) + 1);
    } else {
      setItems([...items, { id: newId(), nombre, cantidad: 1, peso: 0, categoria: guessKind(nombre) }]);
    }
    setName("");
  };
  const edit = (itemId, field, value) => setItems(items.map((o) => (o.id === itemId ? { ...o, [field]: value } : o)));
  const remove = (itemId) => {
    setItems(items.filter((o) => o.id !== itemId));
    setOpenId(null);
  };

  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-2">
        <Label>Mochila</Label>
        <span className="text-xs text-parch-dim">
          {count} {count === 1 ? "objeto" : "objetos"} ·{" "}
          <HelpTip align="center" text="Peso máximo que puedes llevar sin penalización: tu puntuación de Fuerza × 15 (en libras; ≈ ×7,5 kg).">
            carga {capacity} lb
          </HelpTip>
        </span>
      </div>

      <form
        className="mt-1.5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add(name);
        }}
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Añadir a la mochila…"
          aria-label="Nombre del objeto"
          className={`${FIELD} min-w-0 flex-1`}
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="min-h-11 shrink-0 rounded-lg border border-gold/50 bg-gold/10 px-4 text-sm font-semibold text-gold-soft transition hover:bg-gold/20 disabled:opacity-40 sm:min-h-0"
        >
          Añadir
        </button>
      </form>
      {quick.length ? (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Añadir rápido">
          {quick.map((q) => (
            <li key={q}>
              <button
                type="button"
                onClick={() => add(q)}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line bg-ink-2 px-2.5 text-xs text-parch-dim transition hover:border-gold/50 hover:text-gold-soft"
              >
                <span aria-hidden="true" className="text-gold-dim">+</span> {q}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {items.length ? (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {items.map((o) => {
            const kind = kindOf(o);
            const k = KINDS[kind];
            const selected = o.id === openId;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(selected ? null : o.id)}
                  aria-expanded={selected}
                  aria-controls="mochila-detalle"
                  className={`relative flex h-full min-h-24 w-full flex-col items-center justify-start gap-1.5 rounded-xl border px-1.5 pt-3 pb-2 text-center transition ${
                    selected ? "border-gold bg-gold/15 ring-1 ring-gold/50" : "border-line bg-ink-2 hover:border-gold/40"
                  }`}
                  style={{ backgroundImage: `radial-gradient(circle at 50% 0%, ${k.color}22, transparent 70%)` }}
                >
                  <span
                    className="grid h-9 w-9 place-items-center rounded-lg border"
                    style={{ color: k.color, borderColor: `${k.color}55`, background: `${k.color}14` }}
                  >
                    <KindIcon kind={kind} />
                  </span>
                  <span className="line-clamp-2 w-full text-[0.8rem] leading-tight break-words text-parch">{o.nombre}</span>
                  {(Number(o.cantidad) || 1) > 1 ? (
                    <span className="absolute top-1 right-1 rounded-md border border-gold/40 bg-ink px-1 font-mono text-[0.68rem] leading-tight text-gold-soft">
                      ×{o.cantidad}
                    </span>
                  ) : null}
                  {o.notas ? <span aria-hidden="true" className="absolute top-1.5 left-1.5 h-1.5 w-1.5 rounded-full bg-gold-dim" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-line bg-ink-2/50 py-5 text-center text-sm text-parch-dim">
          La mochila está vacía.
        </p>
      )}

      {open ? <ItemEditor key={open.id} item={open} onEdit={(f, v) => edit(open.id, f, v)} onRemove={() => remove(open.id)} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
}

// Details of the selected backpack tile: quantity, kind, notes and remove.
function ItemEditor({ item, onEdit, onRemove, onClose }) {
  const kind = kindOf(item);
  const qty = Number(item.cantidad) || 1;
  const stepBtn =
    "grid h-11 w-11 place-items-center rounded-lg border border-line bg-ink-2 text-lg text-parch transition hover:border-gold/50 hover:text-gold-soft disabled:opacity-40 sm:h-9 sm:w-9";

  return (
    <div id="mochila-detalle" className="step-in mt-2 rounded-xl border border-gold/40 bg-ink-2/80 p-3">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={item.nombre}
          onChange={(e) => onEdit("nombre", e.target.value)}
          aria-label="Nombre del objeto"
          className={`${FIELD} min-w-0 flex-1 font-display`}
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-parch-dim transition hover:text-gold-soft sm:h-9 sm:w-9"
        >
          ✕
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Label className="mr-auto">Cantidad</Label>
        <button type="button" onClick={() => onEdit("cantidad", qty - 1)} disabled={qty <= 1} aria-label="Uno menos" className={stepBtn}>
          −
        </button>
        <input
          type="number"
          min={1}
          value={qty}
          onChange={(e) => onEdit("cantidad", Math.max(1, Number(e.target.value) || 1))}
          aria-label="Cantidad"
          className="h-11 w-16 rounded-lg border border-line bg-panel text-center font-display text-lg text-parch outline-none focus:border-gold/60 sm:h-9"
        />
        <button type="button" onClick={() => onEdit("cantidad", qty + 1)} aria-label="Uno más" className={stepBtn}>
          +
        </button>
      </div>

      <div className="mt-3">
        <Label>Tipo</Label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {Object.entries(KINDS).map(([key, k]) => {
            const active = key === kind;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onEdit("categoria", key)}
                aria-pressed={active}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs transition ${
                  active ? "text-parch" : "border-line text-parch-dim hover:text-parch"
                }`}
                style={active ? { borderColor: k.color, background: `${k.color}22` } : undefined}
              >
                <span style={{ color: k.color }}>
                  <KindIcon kind={key} className="h-4 w-4" />
                </span>
                {k.label}
              </button>
            );
          })}
        </div>
      </div>

      <label className="mt-3 block">
        <Label className="mb-1 block">Notas</Label>
        <input
          type="text"
          value={item.notas ?? ""}
          onChange={(e) => onEdit("notas", e.target.value)}
          placeholder="Cargas, a quién se lo quitaste, qué hace…"
          className={`${FIELD} w-full`}
        />
      </label>

      <button
        type="button"
        onClick={onRemove}
        className="mt-3 min-h-11 w-full rounded-lg border border-red-400/30 text-sm text-red-300/90 transition hover:border-red-400/60 hover:bg-red-400/10 sm:min-h-9"
      >
        Tirar de la mochila
      </button>
    </div>
  );
}

function Purse({ coins, update }) {
  const total = COINS.reduce((sum, [key, , , value]) => sum + (Number(coins[key]) || 0) * value, 0);
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-2">
        <Label>Bolsa</Label>
        <span className="text-xs text-parch-dim">
          ≈ <span className="font-semibold text-gold-soft">{Math.floor(total * 100) / 100}</span> po en total
        </span>
      </div>
      <div className="mt-2 grid max-w-md grid-cols-5 gap-1.5 sm:gap-2">
        {COINS.map(([key, short, label, , light, dark]) => (
          <label key={key} className="flex min-w-0 flex-col items-center gap-1">
            <span
              aria-hidden="true"
              className="grid h-10 w-10 place-items-center rounded-full font-display text-[0.62rem] font-bold tracking-wide shadow-[inset_0_-2px_4px_rgba(0,0,0,0.45),0_2px_6px_rgba(0,0,0,0.4)]"
              style={{
                color: dark,
                background: `radial-gradient(circle at 35% 30%, #ffffffaa, ${light} 45%, ${dark} 120%)`,
                border: `2px solid ${dark}`,
              }}
            >
              {short}
            </span>
            <span className="sr-only">{label}</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={coins[key] ?? 0}
              onChange={(e) => update(["equipment", "coins", key], Math.max(0, Number(e.target.value) || 0))}
              aria-label={`Piezas de ${label.toLowerCase()}`}
              className="w-full rounded-lg border border-line bg-ink-2 px-1 py-1.5 text-center text-base text-parch outline-none focus:border-gold/60 sm:text-sm"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
