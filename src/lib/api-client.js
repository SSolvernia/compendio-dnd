// Same-origin JSON calls to the app's route handlers (cookie session).
export async function apiRequest(path, { method = "GET", body } = {}) {
  try {
    const res = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Sin conexión. Inténtalo de nuevo." } };
  }
}

export function saveSheetRequest({ id, baseUpdatedAt, character }) {
  return id
    ? apiRequest(`/api/sheets/${id}`, { method: "PUT", body: { character, baseUpdatedAt } })
    : apiRequest("/api/sheets", { method: "POST", body: { character } });
}
