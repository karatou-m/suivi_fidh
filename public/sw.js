// Fichiers fixes en cache, pages toujours lues en ligne : aucune donnée
// personnelle n'est conservée par le service worker.
const CACHE = "hifdh-v1";
const FIXES = ["/hors-ligne.html", "/icones/icone-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FIXES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    e.respondWith(fetch(request).catch(() => caches.match("/hors-ligne.html")));
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icones/")) {
    e.respondWith(
      caches.match(request).then(
        (trouve) =>
          trouve ||
          fetch(request).then((reponse) => {
            if (reponse.ok) {
              const copie = reponse.clone();
              e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copie)));
            }
            return reponse;
          }),
      ),
    );
  }
});
