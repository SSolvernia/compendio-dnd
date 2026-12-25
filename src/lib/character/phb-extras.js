"use client";

// PHB 2024 data for the character sheet (subclasses per class; backgrounds and origin
// feats), loaded from /api/phb/* only while signed in: it is not SRD and never ships in
// the public bundle. Client store read with useSyncExternalStore: subscribing starts the
// load (same pattern as the account store), so no useEffect is needed.
import { useCallback, useSyncExternalStore } from "react";
import { useAccount } from "@/lib/auth/hooks";

const loaded = new Map(); // url -> parsed and normalized payload
const pending = new Set();
const listeners = new Set();
const EMPTY = Object.freeze([]);
const NO_ORIGINS = Object.freeze({ backgrounds: EMPTY, feats: EMPTY });

const emit = () => listeners.forEach((l) => l());

async function load(url, normalize) {
  if (loaded.has(url) || pending.has(url)) return;
  pending.add(url);
  try {
    const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
    if (res.ok) {
      loaded.set(url, normalize(await res.json()));
      emit();
    }
  } catch {
    // Offline or server error: SRD data only; the next subscription retries.
  } finally {
    pending.delete(url);
  }
}

function usePhbResource(url, normalize, fallback) {
  const account = useAccount();
  const enabled = account.status === "authed" && Boolean(url);
  const subscribe = useCallback(
    (listener) => {
      listeners.add(listener);
      if (enabled) load(url, normalize);
      return () => listeners.delete(listener);
    },
    [url, enabled, normalize]
  );
  return useSyncExternalStore(
    subscribe,
    () => (enabled ? loaded.get(url) ?? fallback : fallback),
    () => fallback
  );
}

// --- Subclasses ---

// PHB features carry a short `resumen`; the sheet renders `descripcion`.
const normalizeSubclasses = (data) =>
  Object.freeze(
    (data.subclasses || []).map((s) => ({
      slug: s.slug,
      nombre: s.nombre,
      descripcion: s.descripcion || "",
      rasgos: (s.rasgos || []).map((r) => ({ ...r, descripcion: r.descripcion || r.resumen || "" })),
      phb: true,
      // Book it comes from; most private subclasses are PHB 2024 (no `fuente` field).
      fuente: s.fuente || "PHB 2024",
    }))
  );

/** SRD subclasses of the class followed by the PHB ones available to this account. */
export function useSubclassOptions(charClass) {
  const slug = charClass?.slug || "";
  const extra = usePhbResource(slug ? `/api/phb/subclases/${slug}` : "", normalizeSubclasses, EMPTY);
  const srd = charClass?.subclases || EMPTY;
  return extra.length ? [...srd, ...extra] : srd;
}

// --- Backgrounds and origin feats ---

const normalizeOrigins = (data) =>
  Object.freeze({
    backgrounds: Object.freeze((data.backgrounds || []).map((b) => ({ ...b, phb: true }))),
    feats: Object.freeze((data.feats || []).map((f) => ({ ...f, phb: true }))),
  });

/** PHB backgrounds and origin feats ({ backgrounds, feats }; empty when signed out). */
export function usePhbOrigins() {
  return usePhbResource("/api/phb/origenes", normalizeOrigins, NO_ORIGINS);
}

const bySlug = (list) => Object.fromEntries(list.map((x) => [x.slug, x]));
const byName = (a, b) => a.nombre.localeCompare(b.nombre, "es");

/** The SRD index plus the PHB backgrounds and feats (same object when there are none). */
export function withPhbOrigins(srd, origins) {
  if (!origins.backgrounds.length && !origins.feats.length) return srd;
  // PHB origin feats go right after the SRD origin feats in the "add feat" list.
  const srdFeats = srd.lists.feats;
  const afterOrigin = srdFeats.findLastIndex((f) => f.categoria === "origen") + 1;
  return {
    ...srd,
    backgrounds: { ...srd.backgrounds, ...bySlug(origins.backgrounds) },
    feats: { ...srd.feats, ...bySlug(origins.feats) },
    lists: {
      ...srd.lists,
      backgrounds: [...srd.lists.backgrounds, ...origins.backgrounds].sort(byName),
      feats: [...srdFeats.slice(0, afterOrigin), ...[...origins.feats].sort(byName), ...srdFeats.slice(afterOrigin)],
    },
  };
}
