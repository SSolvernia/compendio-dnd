// Character remembered in localStorage for the turn page (until accounts exist).
// External store for useSyncExternalStore — no useEffect. Parsed value is cached by the
// raw string so getSnapshot returns a stable reference.
import { migrate } from "./schema.js";

const KEY = "compendio:turno:personaje";
const listeners = new Set();
let cachedRaw;
let cachedValue = null;

function readRaw() {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function subscribeStoredCharacter(callback) {
  listeners.add(callback);
  const onStorage = (e) => {
    if (e.key === KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function getStoredCharacter() {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedValue = raw ? migrate(JSON.parse(raw)) : null;
    } catch {
      cachedValue = null;
    }
  }
  return cachedValue;
}

export function getServerStoredCharacter() {
  return null;
}

export function setStoredCharacter(character) {
  try {
    if (character) window.localStorage.setItem(KEY, JSON.stringify(character));
    else window.localStorage.removeItem(KEY);
  } catch {
    alert("No se pudo guardar la ficha en este navegador.");
  }
  listeners.forEach((l) => l());
}
