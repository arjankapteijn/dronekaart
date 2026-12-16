// Haalt de officiële dronezones, Natura 2000-gebieden en de landsgrens op.
// Gebruik: node update-zones.mjs (schrijft naar public/data, of naar DATA_DIR)
import { rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const MAP = process.env.DATA_DIR || join(import.meta.dirname, "public/data");

const PAGINA = "https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart";
const NATURA = "https://api.pdok.nl/rvo/natura2000/ogc/v1/collections/natura2000/items?f=json&limit=1000";
const GRENS = "https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1/collections/landgebied/items?f=json&limit=10";

const haal = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(`${r.status} bij ${url}`);
  return r;
};
// Eerst naar een tijdelijk bestand, zodat bezoekers nooit een half bestand krijgen.
const bewaar = async (naam, inhoud) => {
  const doel = join(MAP, naam), tijdelijk = doel + ".tmp";
  await writeFile(tijdelijk, inhoud, { mode: 0o644 });
  await rename(tijdelijk, doel);
};
const tekst = (v) => (Array.isArray(v) ? (v.find((x) => x.lang?.startsWith("nl")) ?? v[0])?.text : v) ?? "";
const rond = (n) => Math.round(n * 1e5) / 1e5;

// Douglas-Peucker; tolerantie in meters.
function vereenvoudig(ring, tol) {
  const kx = 111320 * Math.cos((52.2 * Math.PI) / 180), ky = 111320;
  const p = ring.map(([x, y]) => [x * kx, y * ky]);
  const houd = new Uint8Array(p.length);
  houd[0] = houd[p.length - 1] = 1;
  // Een gesloten ring heeft gelijke eindpunten: splits eerst op het verste punt.
  let ver = 0, verD = -1;
  p.forEach((q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > verD) { verD = d; ver = i; } });
  houd[ver] = 1;
  const stapel = [[0, ver], [ver, p.length - 1]];
  while (stapel.length) {
    const [a, b] = stapel.pop();
    const [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l2 = dx * dx + dy * dy;
    let max = tol, k = -1;
    for (let i = a + 1; i < b; i++) {
      const t = l2 ? Math.max(0, Math.min(1, ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / l2)) : 0;
      const d = Math.hypot(p[i][0] - ax - t * dx, p[i][1] - ay - t * dy);
      if (d > max) { max = d; k = i; }
    }
    if (k > 0) { houd[k] = 1; stapel.push([a, k], [k, b]); }
  }
  return ring.filter((_, i) => houd[i]).map(([x, y]) => [rond(x), rond(y)]);
}
const veelhoeken = (g, tol) =>
  (g.type === "Polygon" ? [g.coordinates] : g.coordinates)
    .map((poly) => poly.map((r) => vereenvoudig(r, tol)).filter((r, i) => r.length >= 4 || i === 0))
    .filter((poly) => poly[0].length >= 4);

// 1. Zones: zoek de actuele link op de pagina van het ministerie.
const html = await (await haal(PAGINA)).text();
const link = [...html.matchAll(/<a [^>]*href="([^"]*downloadfile[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)]
  .find((m) => /json/i.test(m[2]))?.[1].replaceAll("&amp;", "&");
if (!link) throw new Error("Geen JSON-link gevonden; controleer de pagina van het ministerie: " + PAGINA);
if (!/(^|\.)nieuwsienw\.nl$/.test(new URL(link).hostname)) throw new Error("Onverwachte downloadhost: " + link);
const bron = await (await haal(link)).json();
if (!(bron.features?.length > 500)) throw new Error("Onverwacht weinig zones; bestand niet overgenomen.");
// Zonder deze datums start de app niet en kan die niet waarschuwen voor verouderde zones.
if (![bron.metadata?.issued, bron.metadata?.validTo].every(Date.parse)) throw new Error("Uitgifte- of einddatum ontbreekt in het zonebestand.");

const zones = bron.features.map(({ properties: p, geometry: g }) => {
  const l = g.layer, m = l.uom === "ft" ? 0.3048 : 1;
  const z = {
    id: p.identifier, naam: tekst(p.name).replace(/\s+/g, " ").trim(), regel: tekst(p.message).trim(),
    type: p.type, conditie: p.restrictionConditions, reden: p.reason,
    onder: Math.round(l.lower * m), boven: Math.round(l.upper * m),
    tijden: (p.limitedApplicability ?? []).some((a) => a.schedule?.length),
  };
  if (g.type === "Point") {
    if (!(g.extent?.radius > 0)) throw new Error("Cirkel zonder straal: " + z.id);
    return { ...z, cirkel: [...g.coordinates.slice(0, 2), g.extent.radius] };
  }
  if (g.type !== "Polygon") throw new Error(`Onbekende vorm ${g.type} bij ${z.id}`);
  // Officiële zones worden niet vereenvoudigd.
  return { ...z, vlak: g.coordinates.map((r) => r.map(([x, y]) => [rond(x), rond(y)])) };
});

// 2. Natura 2000 en landsgrens, vereenvoudigd (circa 20 m) om de pagina licht te houden.
const n2k = await (await haal(NATURA)).json();
const natura = n2k.features.map((f) => ({ naam: f.properties.naam_n2k, vlakken: veelhoeken(f.geometry, 20) }));
const land = await (await haal(GRENS)).json();
const grens = land.features.flatMap((f) => veelhoeken(f.geometry, 20));
if (!natura.length || !grens.length) throw new Error("Natuurgebieden of landsgrens ontbreken.");

const meta = { opgehaald: new Date().toISOString(), uitgegeven: bron.metadata?.issued, geldigVan: bron.metadata?.validFrom, geldigTot: bron.metadata?.validTo, bron: PAGINA };
await bewaar("zones.js", `window.ZONES=${JSON.stringify({ meta, zones })};\n`);
await bewaar("natuur.js", `window.NATUUR=${JSON.stringify({ natura, grens })};\n`);
console.log(`${zones.length} zones (uitgegeven ${meta.uitgegeven}), ${natura.length} natuurgebieden, ${grens.length} grensvlakken opgeslagen.`);
