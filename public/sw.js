// Service worker básico para el Compendio D&D.
// Estrategia: "stale-while-revalidate" para GET del mismo origen.
// Permite navegar páginas y assets ya visitados sin conexión.

const CACHE = "compendio-dnd-v4";

// Private or per-user routes: always network, never cache (avoids serving someone
// else's account, or a stale redirect after signing out).
const NETWORK_ONLY = [
  /^\/api\//,
  /^\/combate(\/|$)/,
  /^\/turno(\/|$)/, // old name, now a redirect to /combate
  /^\/cuenta(\/|$)/,
  /^\/admin(\/|$)/,
  /^\/entrar$/,
  /^\/registro$/,
  /^\/personaje\/./,
];

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // solo mismo origen
  if (NETWORK_ONLY.some((re) => re.test(url.pathname))) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            cache.put(req, res.clone());
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })()
  );
});
