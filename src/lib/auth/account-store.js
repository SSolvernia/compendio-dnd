// Client-side account store (session + favorite spells), consumed with
// useSyncExternalStore (no useEffect). It loads /api/session lazily on the
// first subscription and again after sign-in/sign-out (refreshAccount).

// status: "loading" | "anon" | "authed"
const LOADING = Object.freeze({ status: "loading", user: null, favorites: new Set(), ready: false });
const ANON = Object.freeze({ status: "anon", user: null, favorites: new Set(), ready: true });

let snapshot = LOADING;
let started = false;
let generation = 0;
const listeners = new Set();

function emit(next) {
  snapshot = next;
  for (const listener of listeners) listener();
}

export async function refreshAccount() {
  const mine = ++generation;
  try {
    const res = await fetch("/api/session", { credentials: "same-origin", cache: "no-store" });
    const data = res.ok ? await res.json() : { user: null };
    if (mine !== generation) return; // a newer refresh won
    emit(
      data.user
        ? { status: "authed", user: data.user, favorites: new Set(data.favorites || []), ready: true }
        : ANON
    );
  } catch {
    if (mine === generation) emit(ANON);
  }
}

export function subscribeAccount(listener) {
  listeners.add(listener);
  if (!started) {
    started = true;
    refreshAccount();
  }
  return () => listeners.delete(listener);
}

export const getAccountSnapshot = () => snapshot;
export const getServerAccountSnapshot = () => LOADING;

/** Optimistic toggle; rolls back if the server refuses. */
export async function toggleFavorite(spellId) {
  if (snapshot.status !== "authed") return;
  const userId = snapshot.user.id;
  const wasFavorite = snapshot.favorites.has(spellId);
  const next = new Set(snapshot.favorites);
  if (wasFavorite) next.delete(spellId);
  else next.add(spellId);
  emit({ ...snapshot, favorites: next });

  let ok = false;
  try {
    const res = await fetch("/api/favorites", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spellId, favorite: !wasFavorite }),
    });
    ok = res.ok;
  } catch {
    ok = false;
  }
  if (!ok && snapshot.user?.id === userId) {
    const rollback = new Set(snapshot.favorites);
    if (wasFavorite) rollback.add(spellId);
    else rollback.delete(spellId);
    emit({ ...snapshot, favorites: rollback });
    alert("No se pudo actualizar el favorito. Inténtalo de nuevo.");
  }
}

// --- Better Auth endpoints (same origin, cookie session) -------------------

async function post(path, body) {
  const res = await fetch(`/api/auth${path}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export async function signIn(username, password) {
  const result = await post("/sign-in/username", { username, password });
  await refreshAccount();
  return result;
}

export async function signOut() {
  await post("/sign-out");
  await refreshAccount();
}

export async function changePassword(currentPassword, newPassword) {
  return post("/change-password", { currentPassword, newPassword, revokeOtherSessions: true });
}
