// Line icons for the basic rules of a turn, keyed by the `slug` of each entry in
// src/data/srd/acciones/basicas.json, plus "rasgo" for class, species and feat entries.
// Drawn on a 24×24 grid; they take the text colour.

const ICONS = {
  // Four-point star: something your character has, not a rule everyone shares
  rasgo: <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" />,
  // Sword
  atacar: (
    <>
      <path d="M20 4l-3.2.7L7 14.5 9.5 17l9.8-9.8z" />
      <path d="M5.5 12.5l6 6" />
      <path d="M7.8 16.2 4 20" />
    </>
  ),
  // Runner
  correr: (
    <>
      <circle cx="15.5" cy="4.5" r="1.8" />
      <path d="M14 8.5l-2.5 5.5 3.5 2 .5 4.5" />
      <path d="M11.5 14l-2 3.5-4.5.5" />
      <path d="M20 9l-2.5 1.5L14 8.5l-4 .5-2 3" />
    </>
  ),
  // Stepping away from a threat
  destrabarse: (
    <>
      <path d="M14 12H3.5" />
      <path d="M7.5 8l-4 4 4 4" />
      <path d="M17.5 9l3.5 6M21 9l-3.5 6" />
    </>
  ),
  // Shield
  esquivar: <path d="M12 3.5l7 2.5v5.5c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6z" />,
  // Offering hand
  ayudar: (
    <>
      <path d="M15 3.5v5M12.5 6h5" />
      <path d="M3 13.5h3l3.2 1.5h4.3a1.6 1.6 0 0 1 0 3.2h-3" />
      <path d="M3 19.5h2.5l5 1.5 9.2-3.8a1.55 1.55 0 0 0-1.3-2.8L15 15.9" />
    </>
  ),
  // Crossed-out eye
  esconderse: (
    <>
      <path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6z" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M4.5 4.5l15 15" />
    </>
  ),
  // Megaphone
  influir: (
    <>
      <path d="M4 10v4h3l8 4.5v-13L7 10z" />
      <path d="M18.5 9.5a4 4 0 0 1 0 5" />
      <path d="M8 14.5V19h2.5v-3.1" />
    </>
  ),
  // Wand and sparks
  magia: (
    <>
      <path d="M4 20 14.5 9.5" />
      <path d="M17.5 3v5M15 5.5h5" />
      <path d="M20 12v2.5M18.75 13.25h2.5" />
      <path d="M9 4v2.5M7.75 5.25h2.5" />
    </>
  ),
  // Hourglass
  preparar: (
    <>
      <path d="M7 3.5h10M7 20.5h10" />
      <path d="M8.5 3.5v3c0 2.2 3.5 3.3 3.5 5.5s-3.5 3.3-3.5 5.5v3" />
      <path d="M15.5 3.5v3c0 2.2-3.5 3.3-3.5 5.5s3.5 3.3 3.5 5.5v3" />
    </>
  ),
  // Magnifying glass
  buscar: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5.5 5.5" />
    </>
  ),
  // Open book
  estudiar: (
    <>
      <path d="M12 6.5C10.3 5.2 7.8 4.5 4 4.5v13c3.8 0 6.3.7 8 2 1.7-1.3 4.2-2 8-2v-13c-3.8 0-6.3.7-8 2z" />
      <path d="M12 6.5v13" />
    </>
  ),
  // Flask
  utilizar: (
    <>
      <path d="M9.5 3.5h5" />
      <path d="M10.5 3.5v5L5.6 17.6a2 2 0 0 0 1.8 2.9h9.2a2 2 0 0 0 1.8-2.9L13.5 8.5v-5" />
      <path d="M7.6 14.5h8.8" />
    </>
  ),
  // Sword and a bolt (a strike out of turn)
  "ataque-de-oportunidad": (
    <>
      <path d="M17 3l-2.8.6L6 11.8 8.2 14l8.2-8.2z" />
      <path d="M4.5 10.5l5 5" />
      <path d="M6.6 13.4 3.5 16.5" />
      <path d="M18.5 12l-3 4.5h4l-3 4.5" />
    </>
  ),
  // Stopwatch with a bolt (a held action going off)
  "accion-preparada": (
    <>
      <circle cx="12" cy="13.5" r="7" />
      <path d="M10 2.5h4M12 2.5v4" />
      <path d="M13 9.5l-2.5 4h3l-2.5 4" />
    </>
  ),
  // Door
  interactuar: (
    <>
      <path d="M6.5 20.5v-15a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v15" />
      <path d="M4 20.5h16" />
      <circle cx="14.3" cy="12.5" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  // Speech bubble
  comunicarte: (
    <>
      <path d="M5.5 4.5h13a2 2 0 0 1 2 2V14a2 2 0 0 1-2 2H11l-4.5 4v-4h-1a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z" />
      <path d="M8 9h8M8 12h5" />
    </>
  ),
  // Move, act, move
  "dividir-movimiento": (
    <>
      <path d="M2.5 12h5" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M16.5 12h5M18.5 9l3 3-3 3" />
    </>
  ),
  // Rough ground
  "terreno-dificil": <path d="M2.5 19.5 9 8l3.5 6 2.5-3.5 6.5 9z" />,
  // Up, over water
  "trepar-nadar-arrastrarte": (
    <>
      <path d="M12 11V3M8.5 6.5 12 3l3.5 3.5" />
      <path d="M3 15.5c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0" />
      <path d="M3 20c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0" />
    </>
  ),
  // Up and down from the ground
  derribado: (
    <>
      <path d="M8 16.5V5M4.5 8.5 8 5l3.5 3.5" />
      <path d="M16 5v11.5M12.5 13l3.5 3.5 3.5-3.5" />
      <path d="M3 20.5h18" />
    </>
  ),
};

// Shown for a rule without its own drawing.
const FALLBACK = (
  <>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
    <path d="M12 8l4.5 7.5h-9z" />
  </>
);

export default function RuleIcon({ slug, className = "h-6 w-6" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[slug] ?? FALLBACK}
    </svg>
  );
}
