// Offline cache. When the app files change, raise the number here and every ?v= in index.html to match.
const N = 30, VERSION = "bc-v" + N;
const SHELL = ["./", "index.html", "config.js", ...["style.css", "theme.js", "legal.js", "account.js", "app.js", "search.js", "sphere.js"].map(f => `${f}?v=${N}`), "manifest.webmanifest", "icons/icon-192.png", "icons/favicon.png", "icons/rose.webp", "stone/rose-day.webp", "stone/rose-night.webp", "stone/lancet-day.webp", "stone/lancet-night.webp", "stone/arcade-day.webp", "stone/arcade-night.webp",
  "stone/cornice-day.webp", "stone/cornice-night.webp", "stone/slab-day.webp", "stone/slab-night.webp", "nave/day.webp", "nave/night.webp", "nave/day-tall.webp", "nave/night-tall.webp",
  "fonts/schola-regular.woff2", "fonts/schola-italic.woff2", "fonts/schola-bold.woff2"];
const DATA = ["data/bible.json", "data/links.bin", "data/bookmatrix.json"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.concat(DATA).map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // config.js is asked for fresh each time, so that turning accounts on doesn't wait for a new version
  if (new URL(req.url).pathname.endsWith("/config.js")) {
    e.respondWith(fetch(req, { cache: "no-cache" }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }).catch(() => caches.match(req))); return;
  }
  // the page itself comes from the network, so a new version shows at once; without a connection (or after 3 seconds) the kept copy is used
  if (req.mode === "navigate") {
    e.respondWith(caches.open(VERSION).then(async c => {
      const kept = await c.match(req, { ignoreSearch: true }) || await c.match("index.html");
      const fresh = fetch(req.url, { cache: "no-cache" }).then(res => { if (res.ok) c.put(req, res.clone()); return res.ok || !kept ? res : kept; });
      if (!kept) return fresh;
      return Promise.race([fresh.catch(() => kept), new Promise(r => setTimeout(r, 3000, kept))]);
    })); return;
  }
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(req); if (hit) return hit;
    const res = await fetch(req, { cache: "no-cache" });
    if (res.ok) c.put(req, res.clone());
    return res;
  }));
});
