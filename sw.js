// Cambia este identificador cuando se necesite invalidar toda la caché instalada.
const CACHE_NAME = "fitrutine-v1";

// Archivos esenciales que se precargan para que la PWA abra sin conexión.
const CACHE_URLS = [
  "./",
  "./index.html",
  "./dia-1.html",
  "./dia-2.html",
  "./dia-3.html",
  "./dia-4.html",
  "./dia-5.html",
  "./css/styles.css",
  "./js/script.js",
  "./js/supabase-config.js",
  "./manifest.json",
  "./img/icons/icon-192.png",
  "./img/icons/icon-512.png",
  "./img/icons/icon-maskable-512.png"
];

// Precarga los recursos antes de instalar el worker y toma el control enseguida.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CACHE_URLS))
  );
  self.skipWaiting();
});

// Elimina las cachés de versiones antiguas y controla las pestañas abiertas.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(
      names
        .filter((name) => name !== CACHE_NAME)
        .map((name) => caches.delete(name))
    ).then(() => self.clients.claim()))
  );
});

// Deja pasar peticiones de API externas y aplica caché solo a recursos propios.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET"
    || url.hostname === "supabase.co"
    || url.hostname.endsWith(".supabase.co")
    || url.hostname === "cdn.jsdelivr.net") {
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" || url.pathname.endsWith(".html")) {
    event.respondWith(networkFirstPages(request));
    return;
  }

  if (url.pathname.endsWith(".css") || url.pathname.endsWith(".js")) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

// Prioriza la red para las páginas y recurre a la copia local si no hay conexión.
async function networkFirstPages(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;

    const fallback = await cache.match("./dia-1.html", { ignoreSearch: true });
    return fallback || Response.error();
  }
}

// Devuelve rápidamente CSS/JS almacenado y actualiza la copia desde la red.
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  const networkPromise = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => cached);

  return cached || networkPromise;
}
