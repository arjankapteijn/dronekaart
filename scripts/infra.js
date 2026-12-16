// Haalt wegen vanaf 80 km/u, autosnelwegen, autowegen, spoor en hoogspanning op.
// Gebruik: npm run infra [-- pad naar Snelheden.gpkg] (schrijft public/data/infra.json)
// Verdachte gegevens worden geweigerd: dan blijft de vorige goede versie staan.
// Los van zones.js: de bron is ruim 300 MB en verandert weinig, dus dit draait op een
// ontwikkelcomputer en het resultaat gaat mee in het image. Nodig: Node 24 en het programma unzip.
import { execFileSync } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  bewaar,
  controleerAantal,
  haal,
  haalTekst,
  IMAGE,
  leesJson,
  minderMag,
  naarGraden,
  naarMeters,
  vereenvoudig,
} from "./bron.js";
import * as I from "../public/infrastructuur.js";
import { totStuk } from "../public/meetkunde.js";

const DOEL = join(IMAGE, "infra.json"),
  RUIM = { signal: AbortSignal.timeout(1_200_000) };
const WKD = "https://downloads.rijkswaterstaatdata.nl/wkd/geogegevens/Geopackage/Maximum%20snelheden/";
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];

// --- Meetkunde ---
// Rijksdriehoek naar lengte/breedte (benadering van Schreutelkamp en Strang van Hees, fout onder 1 m).
const FI = [
  [0, 1, 3235.65389],
  [2, 0, -32.58297],
  [0, 2, -0.2475],
  [2, 1, -0.84978],
  [0, 3, -0.0655],
  [2, 2, -0.01709],
  [1, 0, -0.00738],
  [4, 0, 0.0053],
  [2, 3, -0.00039],
  [4, 1, 0.00033],
  [1, 1, -0.00012],
];
const LA = [
  [1, 0, 5260.52916],
  [1, 1, 105.94684],
  [1, 2, 2.45656],
  [3, 0, -0.81885],
  [1, 3, 0.05594],
  [3, 1, -0.05607],
  [0, 1, 0.01199],
  [3, 2, -0.00256],
  [1, 4, 0.00128],
  [0, 2, 0.00022],
  [2, 0, -0.00022],
  [5, 0, 0.00026],
];
function rdNaarGraden([x, y]) {
  const dx = (x - 155000) * 1e-5,
    dy = (y - 463000) * 1e-5,
    som = (k) => k.reduce((s, [p, q, c]) => s + c * dx ** p * dy ** q, 0);
  return [5.38720621 + som(LA) / 3600, 52.1551744 + som(FI) / 3600];
}
// Lijnen uit een GeoPackage-geometrie (kop + WKB).
function gpkgLijnen(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length),
    lijnen = [];
  let o = 8 + [0, 32, 48, 48, 64][(b[3] >> 1) & 7];
  (function lees() {
    const le = b[o] === 1,
      soort = v.getUint32(o + 1, le),
      n = v.getUint32(o + 5, le);
    o += 9;
    if (soort === 5) {
      for (let i = 0; i < n; i++) lees();
      return;
    }
    if (soort !== 2) throw new Error("Onverwacht geometrietype " + soort);
    const l = [];
    for (let i = 0; i < n; i++, o += 16) l.push([v.getFloat64(o, le), v.getFloat64(o + 8, le)]);
    lijnen.push(l);
  })();
  return lijnen;
}
// Plak losse stukken met gelijke eindpunten aan elkaar; dat scheelt veel punten. Invoer in meters.
function keten(lijnen) {
  const sleutel = (p) => Math.round(p[0]) + "," + Math.round(p[1]),
    einden = new Map(),
    gebruikt = new Uint8Array(lijnen.length);
  lijnen.forEach((l, i) => {
    for (const p of [l[0], l.at(-1)]) {
      const s = sleutel(p);
      einden.has(s) ? einden.get(s).push(i) : einden.set(s, [i]);
    }
  });
  return lijnen.flatMap((start, i) => {
    if (gebruikt[i]) return [];
    gebruikt[i] = 1;
    let l = start.slice();
    for (let kant = 0; kant < 2; kant++, l.reverse())
      for (;;) {
        const s = sleutel(l.at(-1)),
          j = einden.get(s)?.find((k) => !gebruikt[k]);
        if (j == null) break;
        gebruikt[j] = 1;
        const m = lijnen[j];
        l = l.concat(sleutel(m[0]) === s ? m.slice(1) : m.slice(0, -1).reverse());
      }
    return [l];
  });
}
// --- Controle ---
const MINIMUM_KM = {
  weg: 18000,
  spoor: 6000,
  spoortunnel: 100,
  tram: 500,
  hoogspanning: 3500,
  kabel: 2500,
  station: 150,
};
const lengteKm = (lijnen) =>
  lijnen.reduce(
    (s, { p }) =>
      s +
      naarMeters(p).reduce((m, q, i, r) => (i ? m + Math.hypot(q[0] - r[i - 1][0], q[1] - r[i - 1][1]) / 1000 : 0), 0),
    0,
  );
// Op deze openbare plekken staat de uitkomst vast (laatste getal: hooguit zoveel meter). Klopt dat niet, dan klopt de bron of de verwerking niet.
const PLEKKEN = [
  ["A2 bij Breukelen", 4.9879, 52.1711, "weg", 60],
  ["Utrecht Centraal", 5.1101, 52.0894, "spoor", 30],
  ["hoogspanning bij Diemen", 5.01, 52.335, "hoogspanning", 150],
  ["metro onder de Dam", 4.8926, 52.3731, "spoortunnel", 70],
];
export function controleer(nieuw, vorig, { mag = minderMag, nu = Date.now() } = {}) {
  const infra = I.lees(nieuw),
    eerder = vorig ? I.lees(vorig) : null;
  for (const [wat, datum, dagen] of [
    ["wegen", nieuw.meta?.wegen, 120],
    ["OpenStreetMap", nieuw.meta?.osm, 14],
  ]) {
    const oud = (nu - Date.parse(datum)) / 864e5;
    if (!(oud >= -1 && oud <= dagen))
      throw new Error(`Peildatum van ${wat} ontbreekt, ligt in de toekomst of is te oud: ${datum}`);
  }
  for (const [soort, lijnen] of Object.entries(infra)) {
    // Elke lijn moet Nederland raken. Zeekabels en grensspoor mogen doorlopen, maar niet verder dan de landen eromheen.
    // Vangt ook omgewisselde lengte- en breedtegraden.
    for (const { w, z, o, n } of lijnen)
      if (!(w <= 8 && o >= 2 && z <= 56 && n >= 50 && w >= -2 && o <= 12 && z >= 48 && n <= 62))
        throw new Error(`Coördinaat buiten Nederland bij ${soort}: ${w}, ${z}`);
    const km = lengteKm(lijnen),
      was = eerder ? lengteKm(eerder[soort]) : 0;
    if (km < MINIMUM_KM[soort]) throw new Error(`Onverwacht weinig ${soort} (${Math.round(km)} km); niet overgenomen.`);
    controleerAantal(`kilometer ${soort}`, Math.round(km), Math.round(was), mag);
  }
  for (const [plek, lon, lat, soort, hooguit] of PLEKKEN)
    if (!(I.afstand(infra, soort, lon, lat) <= hooguit))
      throw new Error(`Geen ${soort} gevonden bij ${plek}; niet overgenomen.`);
}

// --- 1. Wegen: Wegkenmerkendatabase van Rijkswaterstaat ---
async function wkdBestand(map) {
  const lijst = await haalTekst(WKD, 2);
  const nieuwste = [...lijst.matchAll(/href="(\d\d)-(\d\d)-(\d{4})\.zip"/g)]
    .map(([, d, m, j]) => `${j}-${m}-${d}`)
    .sort()
    .at(-1);
  if (!nieuwste) throw new Error("Geen snelhedenbestand gevonden op " + WKD);
  const url = WKD + nieuwste.split("-").reverse().join("-") + ".zip",
    zip = join(map, "wkd.zip");
  console.log("Ophalen:", url);
  await pipeline(Readable.from(haal(url, 1500, RUIM)), createWriteStream(zip));
  execFileSync("unzip", ["-joq", zip, "*.gpkg", "-d", map]);
  return join(
    map,
    (await readdir(map)).find((f) => f.endsWith(".gpkg")),
  );
}
function leesWegen(bestand) {
  const db = new DatabaseSync(bestand, { readOnly: true });
  // MAXSHD_ALT is de limiet op andere tijden (100 overdag, 130 's nachts): de hoogste telt.
  const rijen = db
    .prepare(
      `SELECT geom FROM Snelheden WHERE BST_CODE NOT IN ('FP','VP','VZ','ERF')
    AND max(CAST(coalesce(MAXSHD,0) AS INT), CAST(coalesce(MAXSHD_ALT,0) AS INT), CAST(coalesce(MAXSHD_STR,0) AS INT)) >= 80`,
    )
    .all();
  const peildatum = db.prepare("SELECT max(NWB_VERSIE) v FROM Snelheden").get().v.slice(0, 10);
  db.close();
  return { peildatum, lijnen: rijen.flatMap((r) => gpkgLijnen(r.geom)).map((l) => naarMeters(l.map(rdNaarGraden))) };
}

// --- 2. Spoor, hoogspanning en overige autosnelwegen/autowegen: OpenStreetMap ---
let osmStand;
async function osm(vraag) {
  const data = `[out:json][timeout:300];area["ISO3166-1"="NL"][admin_level=2]->.nl;${vraag}`;
  for (let poging = 0; poging < 6; poging++) {
    const url = OVERPASS[poging % OVERPASS.length];
    try {
      const d = JSON.parse(
        await haalTekst(url, 300, {
          method: "POST",
          body: new URLSearchParams({ data }),
          headers: { "User-Agent": "dronekaart-infra/1.0" },
          signal: AbortSignal.timeout(400000),
        }),
      );
      // Bij tijdgebrek geeft Overpass een half antwoord met een opmerking.
      if (d.remark) throw new Error(d.remark);
      // Een spiegelserver kan achterlopen: bewaar de echte peildatum, de oudste telt.
      const stand = d.osm3s?.timestamp_osm_base?.slice(0, 10) ?? "";
      if (!osmStand || stand < osmStand) osmStand = stand;
      // 'Nederland' is in OpenStreetMap ook Caribisch Nederland, Aruba, Curaçao en Sint Maarten. Die horen niet op deze kaart.
      return d.elements.filter((e) => !(e.bounds?.maxlon < 0));
    } catch (e) {
      console.error(`${url}: ${e.message.slice(0, 120)}`);
      if (poging < 5) await new Promise((ok) => setTimeout(ok, 30000 * 2 ** poging));
    } // steeds langer wachten, dat vraagt Overpass
  }
  throw new Error("OpenStreetMap (Overpass) gaf geen volledig antwoord.");
}
const lijn = (g) => naarMeters((g ?? []).filter(Boolean).map((p) => [p.lon, p.lat]));
const spanning = (t) => Math.max(0, ...(t.voltage ?? "").split(/[;,]/).map(Number).filter(Number.isFinite));

// Welke stukken liggen meer dan 15 m van een al bekende weg? Alleen die zijn een aanvulling.
function nieuwTenOpzichteVan(lijnen, bekend) {
  const C = 200,
    vak = new Map();
  for (const l of bekend)
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      for (let x = Math.floor((Math.min(a[0], b[0]) - 15) / C); x <= (Math.max(a[0], b[0]) + 15) / C; x++)
        for (let y = Math.floor((Math.min(a[1], b[1]) - 15) / C); y <= (Math.max(a[1], b[1]) + 15) / C; y++) {
          const s = x + "," + y;
          vak.has(s) ? vak.get(s).push([a, b]) : vak.set(s, [[a, b]]);
        }
    }
  const dichtbij = (p) =>
    vak.get(Math.floor(p[0] / C) + "," + Math.floor(p[1] / C))?.some(([a, b]) => totStuk(...p, ...a, ...b) <= 15);
  return lijnen.filter((l) =>
    l.some((p, i) => !dichtbij(p) || (i && !dichtbij([(p[0] + l[i - 1][0]) / 2, (p[1] + l[i - 1][1]) / 2]))),
  );
}

// --- Samenstellen (alleen als dit script zelf start, niet als een test het inlaadt) ---
if (import.meta.main) {
  const tijdelijk = await mkdtemp(join(tmpdir(), "infra-"));
  try {
    const wegen = leesWegen(process.argv.slice(2).find((a) => !a.startsWith("--")) ?? (await wkdBestand(tijdelijk)));
    const spoorweg = await osm(
      `(way["railway"~"^(rail|light_rail|subway|tram|narrow_gauge|preserved|disused)$"](area.nl);way["highway"~"^motorway(_link)?$"](area.nl);way["motorroad"="yes"]["highway"!~"^(proposed|construction)$"](area.nl););out tags geom;`,
    );
    const stroom = await osm(
      `way["power"~"^(line|cable)$"]["voltage"](area.nl);out tags geom;(way["power"~"^(substation|plant)$"]["voltage"](area.nl);way["power"="substation"]["substation"="transmission"](area.nl););out tags geom;relation["power"="substation"]["voltage"](area.nl);out geom;`,
    );
    const hoog = stroom.filter((e) => spanning(e.tags) >= 110000 || e.tags.substation === "transmission");
    const isLijn = (e) => /^(line|cable)$/.test(e.tags.power);
    const ondergronds = (e) =>
      /^(underground|underwater|indoor)$/.test(e.tags.location) ||
      (e.tags.power === "cable" && e.tags.location !== "overground");
    const ring = (g) => {
      const r = lijn(g);
      return r.length > 3 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 1 ? [r] : [];
    };
    const rails = spoorweg.filter((e) => e.tags.railway),
      tunnel = (e) => e.tags.tunnel && !/^(no|building_passage|avalanche_protector)$/.test(e.tags.tunnel);
    const uit = (lijst) => keten(lijst.map((e) => lijn(e.geometry)).filter((l) => l.length > 1));

    const soorten = {
      weg: [
        5,
        [
          ...keten(wegen.lijnen),
          ...keten(
            nieuwTenOpzichteVan(
              spoorweg
                .filter((e) => !e.tags.railway)
                .map((e) => lijn(e.geometry))
                .filter((l) => l.length > 1),
              wegen.lijnen,
            ),
          ),
        ],
      ],
      spoor: [3, uit(rails.filter((e) => e.tags.railway !== "tram" && !tunnel(e)))],
      spoortunnel: [3, uit(rails.filter((e) => e.tags.railway !== "tram" && tunnel(e)))],
      tram: [3, uit(rails.filter((e) => e.tags.railway === "tram"))],
      hoogspanning: [3, uit(hoog.filter((e) => isLijn(e) && !ondergronds(e)))],
      kabel: [3, uit(hoog.filter((e) => isLijn(e) && ondergronds(e)))],
      station: [
        3,
        hoog
          .filter((e) => !isLijn(e))
          .flatMap((e) =>
            e.members ? e.members.filter((m) => m.role !== "inner").flatMap((m) => ring(m.geometry)) : ring(e.geometry),
          ),
      ],
    };
    const lijnen = {};
    for (const [soort, [tol, ruw]] of Object.entries(soorten)) {
      let px = 0,
        py = 0;
      // Hele getallen van 0,00001 graad (ongeveer 1 m), elk als verschil met het vorige punt.
      lijnen[soort] = ruw.map((l) =>
        naarGraden(vereenvoudig(l, tol)).flatMap(([lon, lat]) => {
          const x = Math.round(lon * 1e5),
            y = Math.round(lat * 1e5),
            d = [x - px, y - py];
          px = x;
          py = y;
          return d;
        }),
      );
      console.log(`${soort}: ${ruw.length} lijnen`);
    }
    const data = {
      meta: {
        wegen: wegen.peildatum,
        osm: osmStand,
        licentie: "Bevat OpenStreetMap-gegevens (ODbL 1.0) en de Wegkenmerkendatabase van Rijkswaterstaat",
      },
      lijnen,
    };
    controleer(data, await leesJson(DOEL));
    await bewaar(DOEL, data);
    console.log("Opgeslagen: " + DOEL);
  } finally {
    await rm(tijdelijk, { recursive: true, force: true });
  }
}
