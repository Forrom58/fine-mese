const CACHE = "finemese-1.1.1";
const FILES = [
  "./", "./index.html", "./style.css", "./app.js", "./firebase-config.js", "./manifest.json",
  "./icon-64.png", "./icon-192.png", "./icon-512.png",
  "./icon-maskable-512.png", "./apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Librerie Firebase: prima la cache
  if (url.hostname === "www.gstatic.com" && url.pathname.includes("/firebasejs/")) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const copia = res.clone();
      caches.open(CACHE).then(c => c.put(req, copia));
      return res;
    })));
    return;
  }
  // File dell'app: prima la rete (così arrivano gli aggiornamenti), poi la cache
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(res => {
      const copia = res.clone();
      caches.open(CACHE).then(c => c.put(req, copia));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
  }
  // Tutto il resto (database Firebase) passa senza cache
});
