// Maakt de plaatsenlijst voor het zoekveld: plaatsen, dorpen, gehuchten, wijken en buurten met een punt in de bebouwing.
// Gebruik: node update-plaatsen.mjs   (schrijft public/data/plaatsen.js; download van ongeveer 150 MB)
// Bron: TOP10NL en Bestuurlijke Gebieden van het Kadaster, via PDOK (CC BY 4.0).
// Verdachte gegevens worden geweigerd: dan blijft de vorige goede versie staan. Echt veel minder? Draai met --minder-mag.
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import "./public/regels.js";
import "./public/zoeken.js";

const DOEL = join(import.meta.dirname, "public/data/plaatsen.js");
const API = "https://api.pdok.nl/", { inVlak } = REGELS;
const WIJK = new Set(["wijk", "buurt", "stadsdeel", "deelkern"]);
// Gangbare naam die niet in de bron staat.
const ROEPNAAM = { "'s-Hertogenbosch": "Den Bosch" };

// --- Een punt binnen de bebouwing ---
const oppervlak = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0) / 2);
function zwaartepunt(r) {
  const [ox, oy] = r[0]; let A = 0, X = 0, Y = 0;
  for (let i = 1; i < r.length; i++) { const x = r[i - 1][0] - ox, y = r[i - 1][1] - oy, a = r[i][0] - ox, b = r[i][1] - oy, k = x * b - a * y; A += k; X += (x + a) * k; Y += (y + b) * k; }
  return A ? [ox + X / (3 * A), oy + Y / (3 * A)] : r[0];
}
// Het zwaartepunt van het grootste vlak. Ligt dat erbuiten, dan het punt in een raster dat het verst van de rand ligt.
export function midden(vlakken) {
  const v = vlakken.reduce((a, b) => (oppervlak(b[0]) > oppervlak(a[0]) ? b : a)), z = zwaartepunt(v[0]);
  if (inVlak(...z, v)) return z;
  const xs = v[0].map((p) => p[0]), ys = v[0].map((p) => p[1]), min = (a) => a.reduce((m, q) => Math.min(m, q), Infinity), max = (a) => a.reduce((m, q) => Math.max(m, q), -Infinity), w = min(xs), o = max(xs), s = min(ys), n = max(ys), N = 30;
  let beste = null, ver = -1;
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
    const p = [w + ((o - w) * i) / N, s + ((n - s) * j) / N];
    if (!inVlak(...p, v)) continue;
    const d = v.flat().reduce((m, [x, y]) => Math.min(m, Math.hypot((x - p[0]) * 0.61, y - p[1])), Infinity);
    if (d > ver) { ver = d; beste = p; }
  }
  return beste ?? v[0][0];
}

// --- Samenstellen ---
export function maakLijst(gebieden, gemeenten) {
  const beste = new Map();
  // Omhullende per gemeente: dat scheelt veel rekenwerk.
  const vak = gemeenten.map(({ vlakken }) => vlakken.flatMap((v) => v[0]).reduce(([w, o, z, n], [x, y]) => [Math.min(w, x), Math.max(o, x), Math.min(z, y), Math.max(n, y)], [Infinity, -Infinity, Infinity, -Infinity]));
  for (const { properties: p, geometry } of gebieden) {
    const naam = p.naamnl ?? p.naamofficieel ?? p.naamfries;
    if (!naam || !geometry) continue;
    const [lon, lat] = midden(geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates);
    const g = gemeenten.findIndex((x, i) => lon >= vak[i][0] && lon <= vak[i][1] && lat >= vak[i][2] && lat <= vak[i][3] && x.vlakken.some((v) => inVlak(lon, lat, v)));
    if (g < 0) continue;
    const wijk = WIJK.has(p.typegebied) ? 1 : 0, rang = [p.typegebied === "woonkern" ? 0 : wijk ? 2 : 1, -(p.aantalinwoners ?? 0)];
    const anders = [...new Set([p.naamofficieel, p.naamfries, ROEPNAAM[naam]].filter((n) => n && n !== naam))];
    const rij = [naam, g, Math.round(lon * 1e4), Math.round(lat * 1e4), wijk, ...(anders.length ? [anders] : [])], sleutel = naam + "|" + g, was = beste.get(sleutel);
    // Een woonkern gaat voor het bedrijventerrein of de wijk met dezelfde naam.
    if (!was || rang[0] < was.rang[0] || (rang[0] === was.rang[0] && rang[1] < was.rang[1])) beste.set(sleutel, { rij, rang });
  }
  return [...beste.values()].sort((a, b) => (a.rang[0] === 2) - (b.rang[0] === 2) || a.rang[1] - b.rang[1] || a.rij[0].localeCompare(b.rij[0], "nl")).map((x) => x.rij);
}

// Openbare plekken die binnen zoveel kilometer van de gevonden plaats moeten liggen. Drie ervan liggen aan het water.
const PLEKKEN = [["Lelystad", 5.473, 52.509, 2.5], ["Urk", 5.603, 52.663, 1.5], ["Enkhuizen", 5.283, 52.704, 2], ["Utrecht", 5.121, 52.091, 3], ["Maastricht", 5.69, 50.85, 3], ["Den Bosch", 5.304, 51.69, 3], ["Ljouwert", 5.798, 53.201, 3], ["Schiphol", 4.761, 52.31, 4]];
export function controleer(nieuw, vorig, { minderMag = false } = {}) {
  const lijst = ZOEKEN.lees(nieuw);
  for (const p of lijst) if (!p.bij || !(p.lon > 3 && p.lon < 7.3 && p.lat > 50.7 && p.lat < 53.6)) throw new Error(`Onjuiste plaats: ${p.naam} (${p.lon}, ${p.lat})`);
  if (lijst.length < 12000) throw new Error(`Onverwacht weinig plaatsen (${lijst.length}); niet overgenomen.`);
  if (vorig && lijst.length < vorig.lijst.length * 0.9 && !minderMag) throw new Error(`Veel minder plaatsen dan in de vorige versie (${lijst.length} in plaats van ${vorig.lijst.length}); niet overgenomen.`);
  for (const [naam, lon, lat, km] of PLEKKEN) {
    const [p] = ZOEKEN.zoek(lijst, naam, 1), d = p ? Math.hypot((p.lon - lon) * 68, (p.lat - lat) * 111) : Infinity;
    if (!(d <= km)) throw new Error(`${naam} ligt niet waar het hoort (${d.toFixed(1)} km ernaast); niet overgenomen.`);
  }
}

async function haalAlles(pad) {
  const uit = [];
  for (let url = `${API}${pad}/items?f=json&limit=1000`; url; ) {
    // Alleen de bron zelf, geen doorverwijzingen.
    if (!url.startsWith(API)) throw new Error("Onverwachte link: " + url);
    const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error(`${r.status} bij ${url}`);
    const d = await r.json();
    uit.push(...d.features);
    if (uit.length > 50000) throw new Error("Onverwacht veel gebieden bij " + pad);
    url = d.links?.find((l) => l.rel === "next")?.href;
  }
  console.log(`${pad.split("/").at(-1)}: ${uit.length}`);
  return uit;
}

if (import.meta.main) {
  const gemeenten = (await haalAlles("kadaster/brk-bestuurlijke-gebieden/ogc/v1/collections/gemeentegebied"))
    .map(({ properties: p, geometry: g }) => ({ naam: p.naam === "'s-Gravenhage" ? "Den Haag" : p.naam, provincie: p.ligt_in_provincie_naam, vlakken: g.type === "Polygon" ? [g.coordinates] : g.coordinates })).sort((a, b) => a.naam.localeCompare(b.naam, "nl"));
  const gebieden = [...(await haalAlles("brt/top10nl/ogc/v1/collections/plaats_vlak")), ...(await haalAlles("brt/top10nl/ogc/v1/collections/plaats_multivlak"))];
  const peildatum = gebieden.map((g) => g.properties.tijdstipregistratie ?? "").sort().at(-1).slice(0, 10);
  const nieuw = { meta: { peildatum, licentie: "Kadaster (TOP10NL en Bestuurlijke Gebieden) via PDOK, CC BY 4.0, bewerkt tot punten" }, gemeenten: gemeenten.map((g) => [g.naam, g.provincie]), lijst: maakLijst(gebieden, gemeenten) };
  let vorig = null;
  try { vorig = JSON.parse((await readFile(DOEL, "utf8")).replace(/^window\.\w+=/, "").replace(/;\s*$/, "")); } catch (e) { if (e.code !== "ENOENT") throw e; }
  controleer(nieuw, vorig, { minderMag: process.argv.includes("--minder-mag") });
  const inhoud = `window.PLAATSEN=${JSON.stringify(nieuw)};\n`;
  await writeFile(DOEL + ".tmp", inhoud);
  await rename(DOEL + ".tmp", DOEL);
  console.log(`Opgeslagen: ${nieuw.lijst.length} plaatsen, stand ${peildatum}, ${Math.round(inhoud.length / 1024)} KB, ingepakt ${Math.round(gzipSync(inhoud).length / 1024)} KB.`);
}
