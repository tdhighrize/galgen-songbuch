/* Offline-Cache. Bei Änderungen an Songs/Code VERSION hochzählen. */
const VERSION = "v8";
const FILES = [
  "./", "index.html", "css/style.css", "js/app.js", "js/chords.js", "js/store.js", "js/sync.js", "js/editor.js", "data/songs.js",
  "manifest.webmanifest", "assets/logo.jpg",
  "assets/icons/icon-180.png", "assets/icons/icon-192.png", "assets/icons/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Netzwerk zuerst (damit neue Songs sofort da sind), offline aus dem Cache. */
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== self.location.origin) return;   // GitHub-Abgleich nie cachen
  e.respondWith(
    fetch(e.request)
      .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
