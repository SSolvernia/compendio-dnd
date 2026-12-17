"use client";

import { setIn } from "@/lib/character/schema";
import { ABILITIES, SUBCLASS_LEVEL } from "@/lib/character/constants";
import { useSubclassOptions } from "@/lib/character/phb-extras";
import { Section, Label, TextField, SelectField } from "./ui";

// D&D tops out at level 20: a select avoids the mobile number input that can't be cleared below 1.
const LEVEL_OPTIONS = Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));

const ALIGNMENTS = [
  "Legal bueno", "Neutral bueno", "Caótico bueno",
  "Legal neutral", "Neutral", "Caótico neutral",
  "Legal malvado", "Neutral malvado", "Caótico malvado",
];

export default function Identity({ character, derived, srd, update, setCharacter, className = "" }) {
  const id = character.identity;
  const charClass = srd.classes?.[id.classSlug] || null;
  const subclassUnlocked = derived.level >= SUBCLASS_LEVEL;
  const species = srd.species?.[id.speciesSlug] || null;
  // SRD subclasses plus, when signed in, the PHB 2024 ones of this class.
  const subclasses = useSubclassOptions(charClass);
  const subclassOptions = subclasses.map((s) => ({
    value: s.slug,
    label: s.phb ? `${s.nombre} · PHB 2024` : s.nombre,
  }));
  // A saved PHB subclass stays visible while the list loads (or when signed out).
  if (id.subclassSlug && !subclassOptions.some((o) => o.value === id.subclassSlug)) {
    subclassOptions.push({ value: id.subclassSlug, label: "Subclase del PHB 2024 (inicia sesión)" });
  }

  const opts = (list) => (list || []).map((x) => ({ value: x.slug, label: x.nombre }));

  // Picking a class resets the subclass and initializes proficient saves.
  const pickClass = (slug) => {
    const c = srd.classes?.[slug] || null;
    setCharacter((prev) => {
      let next = setIn(prev, ["identity", "classSlug"], slug);
      next = setIn(next, ["identity", "subclassSlug"], "");
      const saves = Object.fromEntries(ABILITIES.map((a) => [a, false]));
      (c?.salvaciones || []).forEach((a) => (saves[a] = true));
      next = setIn(next, ["proficiencies", "saves"], saves);
      return next;
    });
  };

  // SRD backgrounds plus, when signed in, the PHB 2024 ones (see CharacterSheet).
  const backgroundOptions = (srd.lists?.backgrounds || []).map((b) => ({
    value: b.slug,
    label: b.phb ? `${b.nombre} · PHB 2024` : b.nombre,
  }));
  if (id.backgroundSlug && !backgroundOptions.some((o) => o.value === id.backgroundSlug)) {
    backgroundOptions.push({ value: id.backgroundSlug, label: "Trasfondo del PHB 2024 (inicia sesión)" });
  }

  // Each species has its own lineages, so changing species clears the choice.
  const pickSpecies = (slug) =>
    setCharacter((prev) =>
      setIn(setIn(prev, ["identity", "speciesSlug"], slug), ["identity", "lineageSlug"], "")
    );

  return (
    <Section title="Identidad" className={className}>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          className="col-span-2"
          label="Nombre del personaje"
          value={id.name}
          onChange={(v) => update(["identity", "name"], v)}
          placeholder="Tu héroe…"
        />
        <SelectField
          label="Clase"
          value={id.classSlug}
          onChange={pickClass}
          options={opts(srd.lists?.classes)}
          placeholder="Elige una clase"
        />
        {subclassUnlocked ? (
          <SelectField
            label="Subclase"
            value={id.subclassSlug}
            onChange={(v) => update(["identity", "subclassSlug"], v)}
            options={subclassOptions}
            placeholder={charClass ? "Elige subclase" : "—"}
          />
        ) : (
          <div>
            <Label className="mb-1 block">Subclase</Label>
            <div className="rounded-lg border border-dashed border-line bg-ink-2/50 px-3 py-2 text-sm text-parch-dim/70">
              Se desbloquea a nivel {SUBCLASS_LEVEL}
            </div>
          </div>
        )}
        <SelectField
          label="Nivel"
          value={String(id.level || 1)}
          onChange={(v) => update(["identity", "level"], Number(v) || 1)}
          options={LEVEL_OPTIONS}
          placeholder={null}
        />
        <SelectField
          label="Especie"
          value={id.speciesSlug}
          onChange={pickSpecies}
          options={opts(srd.lists?.species)}
          placeholder="Elige especie"
        />
        {species?.linajes ? (
          <SelectField
            label={species.linajes.etiqueta}
            value={id.lineageSlug}
            onChange={(v) => update(["identity", "lineageSlug"], v)}
            options={opts(species.linajes.lista)}
            placeholder="Elige…"
          />
        ) : null}
        <SelectField
          label="Trasfondo"
          value={id.backgroundSlug}
          onChange={(v) => update(["identity", "backgroundSlug"], v)}
          options={backgroundOptions}
          placeholder="Elige trasfondo"
        />
        <SelectField
          label="Alineamiento"
          value={id.alignment}
          onChange={(v) => update(["identity", "alignment"], v)}
          options={ALIGNMENTS.map((a) => ({ value: a, label: a }))}
          placeholder="—"
        />
        <TextField
          label="Jugador"
          value={id.player}
          onChange={(v) => update(["identity", "player"], v)}
          placeholder="Tu nombre"
        />
      </div>
    </Section>
  );
}
