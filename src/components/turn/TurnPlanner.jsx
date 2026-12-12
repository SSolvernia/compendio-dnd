"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import spells from "@/data/spells.json";
import { SRD } from "@/data/srd";
import { SRD_ACTIONS } from "@/data/srd/acciones";
import { deriveCharacter } from "@/lib/character/derive";
import { deriveTurnActions, TURN_SLOTS } from "@/lib/character/turn";
import { SUBCLASS_LEVEL } from "@/lib/character/constants";
import { setIn } from "@/lib/character/schema";
import { withSign } from "@/lib/character/calculations";
import { saveSheetRequest } from "@/lib/api-client";
import { Section, Label, NumberField, StatBox } from "@/components/character/ui";
import WeaponPicker from "@/components/character/WeaponPicker";
import SpellDetail from "@/components/SpellDetail";
import { ActionList, AttackTable, SpellList } from "./TurnParts";

const BTN =
  "inline-flex items-center gap-1.5 rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-parch-dim transition hover:border-gold/50 hover:text-gold-soft disabled:cursor-wait disabled:opacity-60";

// sheets: the user's saved sheets (summary). sheet: the selected one, or null.
// extraSubclasses: non-SRD subclasses, received as props from the signed-in server page.
export default function TurnPlanner({ sheets = [], sheet = null, extraSubclasses = [] }) {
  const router = useRouter();
  const [character, setCharacter] = useState(() => sheet?.character ?? null);
  const [saved, setSaved] = useState({ character: sheet?.character ?? null, updatedAt: sheet?.updatedAt ?? null });
  const [pending, setPending] = useState(false);
  const [selectedSpell, setSelectedSpell] = useState(null);
  const [units, setUnits] = useState("metrico");

  const update = (path, value) => setCharacter((c) => setIn(c, path, value));
  const dirty = character !== saved.character;

  const derived = useMemo(() => (character ? deriveCharacter(character, SRD) : null), [character]);
  const turn = useMemo(
    () =>
      character
        ? deriveTurnActions(character, derived, {
            srd: SRD,
            actions: SRD_ACTIONS,
            spells,
            extraSubclasses,
          })
        : null,
    [character, derived, extraSubclasses]
  );

  const onSelect = (e) => {
    if (dirty && !confirm("Hay cambios sin guardar en esta ficha. ¿Cambiar de ficha igualmente?")) return;
    router.push(e.target.value ? `/turno?ficha=${e.target.value}` : "/turno");
  };

  const onSave = async () => {
    setPending(true);
    const result = await saveSheetRequest({ id: sheet.id, baseUpdatedAt: saved.updatedAt, character });
    setPending(false);
    if (!result.ok) {
      alert(result.data?.error || "No se pudo guardar la ficha.");
      return;
    }
    setSaved({ character, updatedAt: result.data.updatedAt });
  };

  return (
    <div className="relative z-10 mx-auto max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-6 text-center">
        <p className="font-display text-[0.7rem] uppercase tracking-[0.35em] text-gold-dim">
          Sección privada
        </p>
        <h1 className="mt-2 bg-gradient-to-b from-gold-soft to-gold-dim bg-clip-text font-display text-4xl font-bold tracking-wide text-transparent sm:text-5xl">
          En tu turno
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-parch-dim">
          Qué puedes hacer en tu turno según tu especie, clase, subclase, nivel, armas y conjuros preparados.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {sheets.length ? (
          <label className="inline-flex items-center gap-2 text-sm text-parch-dim">
            Ficha
            <select
              value={sheet?.id ?? ""}
              onChange={onSelect}
              className="rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-parch outline-none focus:border-gold/60"
            >
              {sheet ? null : <option value="">Elige una ficha…</option>}
              {sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {sheet ? (
          <>
            <button onClick={onSave} disabled={pending || !dirty} className={`${BTN} border-gold/40 text-gold-soft`}>
              {pending ? "Guardando…" : "☁ Guardar cambios"}
            </button>
            {dirty && !pending ? <span className="text-xs text-gold-dim">Cambios sin guardar</span> : null}
            <Link href={`/personaje/${sheet.id}`} className={`${BTN} ml-auto`}>
              Abrir ficha completa
            </Link>
          </>
        ) : null}
      </div>

      {!character ? (
        <Section className="mt-5">
          <p className="text-sm leading-relaxed text-parch-dim">
            {sheets.length ? (
              "Elige una de tus fichas guardadas para ver qué puedes hacer en tu turno."
            ) : (
              <>
                Aún no tienes fichas guardadas. Crea tu personaje en la{" "}
                <Link href="/personaje" className="text-gold-soft underline decoration-dotted underline-offset-2">
                  ficha
                </Link>{" "}
                y pulsa <span className="text-parch">☁ Guardar en mi cuenta</span>.
              </>
            )}
          </p>
        </Section>
      ) : (
        <TurnBody
          character={character}
          derived={derived}
          turn={turn}
          update={update}
          extraSubclasses={extraSubclasses}
          onSpell={setSelectedSpell}
        />
      )}

      {selectedSpell ? (
        <SpellDetail
          spell={selectedSpell}
          onClose={() => setSelectedSpell(null)}
          unidad={units}
          setUnidad={setUnits}
        />
      ) : null}
    </div>
  );
}

function TurnBody({ character, derived, turn, update, extraSubclasses, onSpell }) {
  const id = character.identity;
  const charClass = SRD.classes[id.classSlug] || null;
  const species = SRD.species[id.speciesSlug] || null;
  const subclassOptions = [
    ...(charClass?.subclases || []).map((s) => ({ value: s.slug, label: s.nombre, group: "SRD" })),
    ...extraSubclasses
      .filter((s) => s.claseSlug === id.classSlug)
      .map((s) => ({ value: s.slug, label: s.nombre, group: "Manual del jugador 2024" })),
  ];
  const knownSubclass = subclassOptions.some((o) => o.value === id.subclassSlug);

  return (
    <div className="mt-5 space-y-5">
      {/* Who */}
      <Section title={id.name || "Personaje sin nombre"}>
        <p className="text-sm text-parch-dim">
          {charClass ? `${charClass.nombre} ${derived.level}` : "Sin clase"}
          {turn.subclass ? ` · ${turn.subclass.nombre}` : ""}
          {species ? ` · ${species.nombre}${derived.lineage ? ` (${derived.lineage.nombre})` : ""}` : ""}
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-[120px_minmax(0,1fr)_minmax(0,1.4fr)]">
          <NumberField
            label="Nivel"
            value={id.level}
            min={1}
            max={20}
            onChange={(v) => update(["identity", "level"], v || 1)}
          />
          <label className="block">
            <Label className="mb-1 block">Subclase</Label>
            {charClass && derived.level >= SUBCLASS_LEVEL ? (
              <select
                value={knownSubclass ? id.subclassSlug : ""}
                onChange={(e) => update(["identity", "subclassSlug"], e.target.value)}
                className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-parch outline-none focus:border-gold/60"
              >
                <option value="">Elige subclase</option>
                {["SRD", "Manual del jugador 2024"].map((group) => (
                  <optgroup key={group} label={group}>
                    {subclassOptions
                      .filter((o) => o.group === group)
                      .map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            ) : (
              <div className="rounded-lg border border-dashed border-line bg-ink-2/50 px-3 py-2 text-sm text-parch-dim/70">
                {charClass ? `Se desbloquea a nivel ${SUBCLASS_LEVEL}` : "Elige clase en la ficha"}
              </div>
            )}
          </label>
          <div>
            <Label className="mb-1 block">Armas</Label>
            <WeaponPicker
              weapons={character.equipment.weapons}
              catalog={SRD.equipment.armas}
              onChange={(list) => update(["equipment", "weapons"], list)}
            />
          </div>
        </div>
      </Section>

      {/* Quick numbers */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatBox
          label="Velocidad"
          value={`${turn.speed.total} m`}
          sub={`Corriendo: ${turn.speed.dash} m`}
        />
        <StatBox label="Ataques" value={turn.attacksPerAction} sub="por acción de Atacar" />
        <StatBox label="CA" value={derived.ac} />
        <StatBox
          label="Conjuros"
          value={turn.caster ? `CD ${turn.caster.dc}` : "—"}
          sub={turn.caster ? `Ataque ${withSign(turn.caster.attack)}` : "Sin lanzamiento"}
        />
      </div>

      {/* Turn slots */}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {TURN_SLOTS.map((slot) => (
          <Section key={slot.key} title={slot.label} className={slot.key === "accion" ? "xl:row-span-2" : ""}>
            {slot.key === "movimiento" ? (
              <p className="mb-3 text-sm text-parch">
                Hasta <span className="font-semibold text-gold-soft">{turn.speed.total} m</span> este turno
                {turn.speed.total !== turn.speed.base ? (
                  <span className="text-parch-dim"> (base {turn.speed.base} m)</span>
                ) : null}
                .
              </p>
            ) : null}

            {slot.key === "accion" ? (
              <div className="mb-4">
                <Label>
                  Atacar · {turn.attacksPerAction} {turn.attacksPerAction === 1 ? "ataque" : "ataques"}
                </Label>
                <AttackTable attacks={turn.attacks} />
                {turn.attackOptions.length ? (
                  <div className="mt-3">
                    <Label>En lugar de un ataque o al atacar</Label>
                    <ActionList items={turn.attackOptions} />
                  </div>
                ) : null}
              </div>
            ) : null}

            <ActionList items={turn.groups[slot.key].filter((e) => !e.basic)} />

            {turn.spells[slot.key]?.length ? (
              <div className="mt-3">
                <Label>Conjuros</Label>
                <SpellList spells={turn.spells[slot.key]} onSpell={onSpell} />
              </div>
            ) : null}

            {turn.groups[slot.key].some((e) => e.basic) ? (
              <details className="mt-3 group">
                <summary className="cursor-pointer text-xs uppercase tracking-[0.14em] text-gold-dim hover:text-gold-soft">
                  Reglas básicas ({turn.groups[slot.key].filter((e) => e.basic).length})
                </summary>
                <ActionList items={turn.groups[slot.key].filter((e) => e.basic)} compact />
              </details>
            ) : null}
          </Section>
        ))}

        {turn.spells.otros.length ? (
          <Section title="Fuera del turno">
            <p className="mb-2 text-xs text-parch-dim">Conjuros con tiempo de lanzamiento mayor que una acción.</p>
            <SpellList spells={turn.spells.otros} onSpell={onSpell} />
          </Section>
        ) : null}
      </div>
    </div>
  );
}
