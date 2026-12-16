// Bewaart de app in de browser, zodat die meteen opent en ook zonder internet werkt.
// Alleen eigen bestanden: geen weer, kaartbeelden of locaties.
/* global VERSIE, BESTANDEN -- uit versie.js, dat de server maakt */
importScripts("versie.js");

// Elke versie heeft een eigen opslag, dus oude en nieuwe bestanden lopen nooit door elkaar.
const CACHE = `dronekaart-${VERSIE}`;
const DAGELIJKS = /\/data\/(zones|natuur)\.json$/;
const WACHT = 4000; // milliseconden

self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(BESTANDEN.map((pad) => new Request(pad, { cache: "no-cache" }))))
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

const bewaard = async (verzoek) => (await caches.open(CACHE)).match(verzoek, { ignoreSearch: true });

// De app zelf: meteen uit de opslag. Een nieuwe versie komt binnen via versie.js.
const uitOpslag = async (verzoek) => (await bewaard(verzoek)) ?? fetch(verzoek);

// Zones en natuur: eerst het netwerk, en na 4 seconden of zonder bereik de laatst bewaarde versie.
async function versVanNet(e) {
  const net = fetch(e.request, { cache: "no-cache" }).then(async (r) => {
    if (r.ok) await (await caches.open(CACHE)).put(e.request, r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  try {
    const r = await Promise.race([net, new Promise((ok) => setTimeout(ok, WACHT))]);
    return r?.ok ? r : ((await bewaard(e.request)) ?? r ?? (await net));
  } catch {
    return (await bewaard(e.request)) ?? Response.error();
  }
}

self.addEventListener("fetch", (e) => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== "GET" || origin !== location.origin) return;
  e.respondWith(DAGELIJKS.test(pathname) ? versVanNet(e) : uitOpslag(e.request));
});
