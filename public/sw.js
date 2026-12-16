// Eerst het netwerk (verse zones), na 4 seconden of zonder bereik de laatst bewaarde versie.
// Alleen eigen bestanden worden bewaard: geen weer, kaartbeelden of locaties.
const CACHE = "dronekaart-v4";
const BESTANDEN = [
  "./",
  "style.css",
  "app.js",
  "scherm.js",
  "ophalen.js",
  "instellingen.js",
  "kaart.js",
  "weer.js",
  "plek.js",
  "oordeel.js",
  "zoekveld.js",
  "locatie.js",
  "teksten.js",
  "daglicht.js",
  "meetkunde.js",
  "regels.js",
  "infrastructuur.js",
  "zoeken.js",
  "drones.js",
  "data/zones.json",
  "data/natuur.json",
  "data/infra.json",
  "data/plaatsen.json",
  "vendor/leaflet/leaflet.js",
  "vendor/leaflet/leaflet.css",
  "manifest.webmanifest",
  "icons/icon-192.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(BESTANDEN))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const net = fetch(e.request, { cache: "no-cache" }).then(async (r) => {
    if (r.ok) await (await caches.open(CACHE)).put(e.request, r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(
    (async () => {
      const oud = () => caches.match(e.request, { ignoreSearch: true });
      try {
        const r = await Promise.race([net, new Promise((ok) => setTimeout(ok, 4000))]);
        return r?.ok ? r : ((await oud()) ?? r ?? (await net));
      } catch {
        return (await oud()) ?? Response.error();
      }
    })(),
  );
});
