"use client";

// PHB 2024 subclasses for the character sheet, loaded per class from
// /api/phb/subclases/<class> only while signed in (they are not SRD and never ship in
// the public bundle). Client store read with useSyncExternalStore: subscribing starts
// the load (same pattern as the account store), so no useEffect is needed.
import { useCallback, useSyncExternalStore } from "react";
import { useAccount } from "@/lib/auth/hooks";

const loaded = new Map(); // classSlug -> normalized subclass list
const pending = new Set();
const listeners = new Set();
const EMPTY = Object.freeze([]);

const emit = () => listeners.forEach((l) => l());

// PHB features carry a short `resumen`; the sheet renders `descripcion`.
const normalize = (s) => ({
  slug: s.slug,
  nombre: s.nombre,
  descripcion: s.descripcion || "",
  rasgos: (s.rasgos || []).map((r) => ({ ...r, descripcion: r.descripcion || r.resumen || "" })),
  phb: true,
});

async function load(classSlug) {
  if (loaded.has(classSlug) || pending.has(classSlug)) return;
  pending.add(classSlug);
  try {
    const res = await fetch(`/api/phb/subclases/${classSlug}`, { credentials: "same-origin", cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      loaded.set(classSlug, Object.freeze((data.subclasses || []).map(normalize)));
      emit();
    }
  } catch {
    // Offline or server error: SRD subclasses only; the next subscription retries.
  } finally {
    pending.delete(classSlug);
  }
}

/** PHB subclasses of `classSlug` (empty while loading, signed out or unavailable). */
export function useExtraSubclasses(classSlug) {
  const account = useAccount();
  const enabled = account.status === "authed" && Boolean(classSlug);
  const subscribe = useCallback(
    (listener) => {
      listeners.add(listener);
      if (enabled) load(classSlug);
      return () => listeners.delete(listener);
    },
    [classSlug, enabled]
  );
  const list = useSyncExternalStore(
    subscribe,
    () => (enabled ? loaded.get(classSlug) ?? EMPTY : EMPTY),
    () => EMPTY
  );
  return list;
}

/** SRD subclasses of the class followed by the PHB ones available to this account. */
export function useSubclassOptions(charClass) {
  const extra = useExtraSubclasses(charClass?.slug || "");
  const srd = charClass?.subclases || EMPTY;
  return extra.length ? [...srd, ...extra] : srd;
}
