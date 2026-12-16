// Haalt de officiële dronezones, Natura 2000-gebieden en de landsgrens op.
// Gebruik: npm run zones (schrijft naar public/data, of naar DATA_DIR)
// Verdachte gegevens worden geweigerd: dan blijft de vorige goede versie staan.
import { join } from "node:path";
import {
  bewaar,
  controleerAantal,
  haalJson,
  haalTekst,
  IMAGE,
  leesJson,
  naarGraden,
  naarMeters,
  vereenvoudig,
} from "./bron.js";
import { ergste, raakt, zone } from "../public/regels.js";

const MAP = process.env.DATA_DIR || IMAGE;

// Het ministerie zet het zonebestand op twee sites, en die lopen niet altijd gelijk.
const PAGINAS = [
  "https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/waar-kan-ik-vliegen",
  "https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart",
];
// Op de server van Amazon staan ook bestanden van anderen: daar telt alleen de map waar het ministerie naar linkt.
const vertrouwd = ({ protocol, hostname, host, pathname }) =>
  protocol === "https:" &&
  (/(^|\.)nieuwsienw\.nl$/.test(hostname) ||
    (host === "s3.eu-west-1.amazonaws.com" && pathname.startsWith("/np-site/")));
const NATURA = "https://api.pdok.nl/rvo/natura2000/ogc/v1/collections/natura2000/items?f=json&limit=1000";
const GRENS =
  "https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1/collections/landgebied/items?f=json&limit=10";

const tekst = (v) => (Array.isArray(v) ? (v.find((x) => x.lang?.startsWith("nl")) ?? v[0])?.text : v) ?? "";
const rond = (n) => Math.round(n * 1e5) / 1e5;

// Ruim om Nederland en de Noordzee. Vangt ook omgewisselde lengte- en breedtegraden.
const controleerPunt = ([x, y], wat) => {
  if (!(Number.isFinite(x) && Number.isFinite(y) && x >= 2 && x <= 8 && y >= 50 && y <= 56))
    throw new Error(`Coördinaat buiten Nederland bij ${wat}: ${x}, ${y}`);
};
// De vorige goede versie, of anders die uit het image.
async function vorige(naam) {
  for (const map of [MAP, IMAGE])
    try {
      return await leesJson(join(map, naam));
    } catch {
      // Niet aanwezig of beschadigd: probeer de volgende map.
    }
  return {};
}
const veelhoeken = (g, tol) =>
  (g.type === "Polygon" ? [g.coordinates] : g.coordinates)
    .map((poly) =>
      poly
        .map((r) => naarGraden(vereenvoudig(naarMeters(r), tol)).map(([x, y]) => [rond(x), rond(y)]))
        .filter((r, i) => r.length >= 4 || i === 0),
    )
    .filter((poly) => poly[0].length >= 4);

// 1. Zones: zoek op een pagina van het ministerie de actuele link en controleer dat bestand helemaal.
async function leesZones(pagina) {
  // In stukken per link, zodat een vreemde pagina het zoeken niet kan laten vastlopen.
  const link = (await haalTekst(pagina, 2))
    .split(/<a(?=\s)/i)
    .slice(1)
    .map((s) => {
      const open = s.indexOf(">"),
        dicht = s.search(/<\/a>/i);
      return { href: s.slice(0, open).match(/\shref="([^"]*)"/i)?.[1] ?? "", tekst: s.slice(open + 1, dicht) };
    })
    .find((a) => /downloadfile|\.json(\?|$)/i.test(a.href) && /json/i.test(a.tekst))
    ?.href.replaceAll("&amp;", "&");
  if (!link) throw new Error("Geen JSON-link gevonden; controleer de pagina van het ministerie: " + pagina);
  if (!vertrouwd(new URL(link))) throw new Error("Onverwachte downloadhost of geen https: " + link);
  const bron = await haalJson(link, 20);
  if (!(bron.features?.length > 500)) throw new Error("Onverwacht weinig zones; bestand niet overgenomen.");
  // Zonder deze datums start de app niet en kan die niet waarschuwen voor verouderde zones.
  if (![bron.metadata?.issued, bron.metadata?.validFrom, bron.metadata?.validTo].every(Date.parse))
    throw new Error("Uitgifte-, ingangs- of einddatum ontbreekt in het zonebestand.");
  if (Date.parse(bron.metadata.validFrom) > Date.now())
    throw new Error(`Het zonebestand geldt pas vanaf ${bron.metadata.validFrom}; niet overgenomen.`);
  if (Date.parse(bron.metadata.validTo) < Date.now())
    throw new Error(`Het zonebestand gold tot ${bron.metadata.validTo}; niet overgenomen.`);
  // Een datum in de toekomst zou elk later bestand tegenhouden.
  if (Date.parse(bron.metadata.issued) > Date.now())
    throw new Error(`De uitgiftedatum ligt in de toekomst: ${bron.metadata.issued}`);

  const zones = bron.features.map(({ properties: p, geometry: g }) => {
    const l = g.layer,
      m = { m: 1, ft: 0.3048 }[l?.uom];
    if (!m || !Number.isFinite(l.lower) || !Number.isFinite(l.upper))
      throw new Error("Onbekende hoogte of eenheid bij " + p.identifier);
    const z = {
      id: p.identifier,
      naam: tekst(p.name).replace(/\s+/g, " ").trim() || "Naamloze zone",
      regel: tekst(p.message).trim(),
      type: p.type,
      conditie: p.restrictionConditions,
      reden: p.reason,
      // Alleen een hoogte boven de grond (AGL) is bruikbaar; anders telt de zone vanaf de grond.
      onder: l.lowerReference === "AGL" ? Math.round(l.lower * m) : 0,
      boven: Math.round(l.upper * m),
      tijden: (p.limitedApplicability ?? []).some((a) => a.schedule?.length),
    };
    if (g.type === "Point") {
      const straal = g.extent?.radius;
      if (!(Number.isFinite(straal) && straal >= 50 && straal <= 50000))
        throw new Error(`Cirkel zonder geloofwaardige straal in meters: ${z.id} (${straal})`);
      controleerPunt(g.coordinates, z.id);
      return { ...z, cirkel: [...g.coordinates.slice(0, 2), straal] };
    }
    if (g.type !== "Polygon") throw new Error(`Onbekende vorm ${g.type} bij ${z.id}`);
    if (!g.coordinates.length || g.coordinates.some((r) => r.length < 4))
      throw new Error("Vlak zonder geldige rand: " + z.id);
    for (const r of g.coordinates) for (const punt of r) controleerPunt(punt, z.id);
    // Officiële zones worden niet vereenvoudigd.
    return { ...z, vlak: g.coordinates.map((r) => r.map(([x, y]) => [rond(x), rond(y)])) };
  });

  controleerAantal("zones", zones.length, vorigeZones.zones?.length);
  // Op deze vliegvelden mag je nooit vrij vliegen. Klopt dat niet, dan klopt het bestand of de verwerking niet.
  for (const [plek, x, y] of [
    ["Schiphol", 4.7612, 52.3095],
    ["Rotterdam", 4.44, 51.957],
    ["Eelde", 6.58, 53.125],
  ]) {
    const oordelen = zones
      .filter((z) => raakt(z, x, y))
      .map((z) => zone(z, { sub: "A1", hoogte: 120, datum: new Date() }))
      .filter(Boolean);
    if (ergste(oordelen) !== 2)
      throw new Error(`Luchthaven ${plek} is niet verboden volgens dit bestand; niet overgenomen.`);
  }
  return { zones, metadata: bron.metadata, pagina };
}

const vorigeZones = await vorige("zones.json");
const pogingen = await Promise.allSettled(PAGINAS.map(leesZones));
const fouten = pogingen.flatMap((p, i) => (p.status === "rejected" ? [`${PAGINAS[i]}: ${p.reason.message}`] : []));
if (fouten.length === PAGINAS.length) throw new Error("Geen bruikbaar zonebestand gevonden.\n" + fouten.join("\n"));
for (const f of fouten) console.warn("Bron overgeslagen: " + f);
// Het laatst uitgegeven bestand telt.
const { zones, metadata, pagina } = pogingen
  .flatMap((p) => p.value ?? [])
  .reduce((a, b) => (Date.parse(b.metadata.issued) > Date.parse(a.metadata.issued) ? b : a));
// Valt de pagina met het nieuwste bestand uit, dan mag de andere geen oudere regels terugzetten.
if (Date.parse(metadata.issued) < Date.parse(vorigeZones.meta?.uitgegeven))
  throw new Error(
    `Het gevonden zonebestand (${metadata.issued}) is ouder dan de vorige versie (${vorigeZones.meta.uitgegeven}); niet overgenomen.`,
  );

// 2. Natura 2000 en landsgrens, vereenvoudigd (circa 20 m) om de pagina licht te houden.
async function leesNatuur(vorig) {
  const n2k = await haalJson(NATURA, 60);
  const natura = n2k.features.map((f) => ({ naam: f.properties.naam_n2k, vlakken: veelhoeken(f.geometry, 20) }));
  const land = await haalJson(GRENS, 20);
  const grens = land.features.flatMap((f) => veelhoeken(f.geometry, 20));
  if (!natura.length || !grens.length) throw new Error("Natuurgebieden of landsgrens ontbreken.");
  for (const { naam, vlakken } of [...natura, { naam: "landsgrens", vlakken: grens }])
    for (const punt of vlakken.flat(2)) controleerPunt(punt, naam);
  controleerAantal("natuurgebieden", natura.length, vorig.natura?.length);
  controleerAantal("grensvlakken", grens.length, vorig.grens?.length);
  return { natura, grens };
}
// Deze gebieden veranderen bijna nooit. Lukt het ophalen niet, dan houdt dat nieuwe zones niet tegen.
const vorigeNatuur = await vorige("natuur.json");
const { natura, grens } = await leesNatuur(vorigeNatuur).catch((fout) => {
  if (!vorigeNatuur.natura?.length || !vorigeNatuur.grens?.length) throw fout;
  console.warn("Bron overgeslagen: Natura 2000 en landsgrens: " + fout.message);
  return vorigeNatuur;
});

const meta = {
  opgehaald: new Date().toISOString(),
  uitgegeven: metadata.issued,
  geldigVan: metadata.validFrom,
  geldigTot: metadata.validTo,
  bron: pagina,
};
await bewaar(join(MAP, "zones.json"), { meta, zones });
await bewaar(join(MAP, "natuur.json"), { natura, grens });
console.log(
  `${zones.length} zones (uitgegeven ${meta.uitgegeven}), ${natura.length} natuurgebieden, ${grens.length} grensvlakken opgeslagen.`,
);
