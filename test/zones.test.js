// Draait het echte ophaalscript als los proces, met een nagemaakte bron.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const HIER = import.meta.dirname,
  OUD = '{"zones":[]}\n',
  OUD_NATUUR = '{"natura":[],"grens":[]}\n';
const voorbeeld = (naam) => readFile(join(HIER, "voorbeeld", naam), "utf8");
const gebied = {
  type: "Polygon",
  coordinates: [
    [
      [5, 52],
      [5.1, 52],
      [5.1, 52.1],
      [5, 52.1],
      [5, 52],
    ],
  ],
};

const NIEUW = "veiligdronevliegen.nl",
  S3 = "https://s3.eu-west-1.amazonaws.com/np-site/zones.json",
  OVER_EEN_JAAR = new Date(Date.now() + 365 * 864e5).toISOString();
// Een geldige bron; elke test past daar één ding aan. De tweede site ligt eruit: zo is elke controle op één bestand zichtbaar.
async function geldigeBron() {
  const zones = JSON.parse(await voorbeeld("zones.json"));
  zones.metadata.validTo = OVER_EEN_JAAR;
  // Het script weigert een verdacht klein bestand en een bestand zonder deze luchthavens.
  const kopie = (coordinates) => {
    const z = structuredClone(zones.features[0]);
    if (coordinates) z.geometry.coordinates = coordinates;
    return z;
  };
  zones.features.push(
    ...[
      [4.7612, 52.3095],
      [4.44, 51.957],
      [6.58, 53.125],
    ].map(kopie),
    ...Array.from({ length: 500 }, () => kopie()),
  );
  return {
    "luchtvaartindetoekomst.nl": { body: await voorbeeld("pagina.html") },
    "fileid=20": { body: zones },
    [NIEUW]: { status: 404, body: "" },
    natura2000: { body: { features: [{ properties: { naam_n2k: "Voorbeeldgebied" }, geometry: gebied }] } },
    landgebied: { body: { features: [{ geometry: { type: "MultiPolygon", coordinates: [gebied.coordinates] } }] } },
  };
}

// Beide sites werken en de tweede heeft een bestand van een dag later.
async function tweeBronnen() {
  const bron = await geldigeBron(),
    later = structuredClone(zones(bron));
  later.metadata.issued = "2026-11-19T08:13:03Z";
  return {
    ...bron,
    [NIEUW]: {
      body: `<a href="${S3}" title="Original URL:https://www.nieuwsienw.nl/api/documents/downloadfile?fileid=5"><i></i>JSON-bestand</a>`,
    },
    "amazonaws.com/": { body: later },
  };
}

async function haalOp(t, bron, { vorig = OUD, vorigeNatuur = OUD_NATUUR, opties = [] } = {}) {
  const map = await mkdtemp(join(tmpdir(), "dronekaart-"));
  t.after(() => rm(map, { recursive: true, force: true }));
  const nepbron = join(map, "nepbron.json"),
    data = join(map, "data");
  await mkdir(data);
  await writeFile(nepbron, JSON.stringify(bron));
  await writeFile(join(data, "zones.json"), vorig);
  await writeFile(join(data, "natuur.json"), vorigeNatuur);
  const { status, stderr } = spawnSync(
    process.execPath,
    ["--import", pathToFileURL(join(HIER, "nepbron.js")).href, join(HIER, "../scripts/zones.js"), ...opties],
    { encoding: "utf8", env: { PATH: process.env.PATH, DATA_DIR: data, NEPBRON: nepbron } },
  );
  const lees = async (naam) => JSON.parse(await readFile(join(data, naam), "utf8"));
  return {
    status,
    stderr,
    lees,
    bestanden: await readdir(data),
    zonesbestand: await readFile(join(data, "zones.json"), "utf8"),
    natuurbestand: await readFile(join(data, "natuur.json"), "utf8"),
  };
}

test("ontleedt cirkels, vlakken met gaten, voeten, taal en tijden", async (t) => {
  const r = await haalOp(t, await geldigeBron());
  assert.equal(r.status, 0, r.stderr);
  const ZONES = await r.lees("zones.json"),
    NATUUR = await r.lees("natuur.json");
  const [cirkel, vlak] = ZONES.zones;
  assert.deepEqual(cirkel.cirkel, [5.677222, 53.451667, 3000]);
  assert.equal(cirkel.naam, "Nabij vliegveld");
  assert.equal(cirkel.regel, "Hier niet toegestaan", "de Nederlandse tekst telt, ook als die niet vooraan staat");
  assert.equal(cirkel.tijden, false);
  assert.deepEqual([vlak.onder, vlak.boven], [305, 914], "voeten worden meters");
  assert.equal(vlak.vlak.length, 2, "het gat in de zone blijft bestaan");
  assert.deepEqual(vlak.vlak[0][0], [5.12346, 52]);
  assert.equal(vlak.tijden, true);
  assert.equal(ZONES.meta.geldigTot, OVER_EEN_JAAR);
  assert.equal(NATUUR.natura[0].naam, "Voorbeeldgebied");
  assert.equal(NATUUR.grens.length, 1);
  assert.deepEqual(r.bestanden.sort(), ["natuur.json", "zones.json"], "geen tijdelijke bestanden over");
});

const zones = (b) => b["fileid=20"].body,
  pagina = (b) => b["luchtvaartindetoekomst.nl"];
// [wat er mis is, hoe de bron verandert, waar de foutmelding over moet gaan]
const WEIGER = [
  [
    "de JSON-link ontbreekt",
    (b) => {
      pagina(b).body = pagina(b).body.replace(/<p>.*JSON.*<\/p>/, "");
    },
    /link/i,
  ],
  [
    "de link wijst naar een andere host",
    (b) => {
      pagina(b).body = pagina(b).body.replaceAll("www.nieuwsienw.nl", "nieuwsienw.nl.example.com");
    },
    /host/i,
  ],
  [
    "de host lijkt alleen op de echte",
    (b) => {
      pagina(b).body = pagina(b).body.replaceAll("www.nieuwsienw.nl", "nepnieuwsienw.nl");
    },
    /host/i,
  ],
  [
    "de link gebruikt geen https",
    (b) => {
      pagina(b).body = pagina(b).body.replaceAll("https://www.nieuwsienw.nl", "http://www.nieuwsienw.nl");
    },
    /geen https: http:/i,
  ],
  [
    "de download verwijst door naar een andere host",
    (b) => {
      b["elders.example"] = { body: zones(b) };
      b["fileid=20"] = { naar: "https://elders.example/zones" };
    },
    /doorverwijzing/i,
  ],
  [
    "de pagina is veel te groot",
    (b) => {
      pagina(b).body += " ".repeat(2e6);
    },
    /te groot/i,
  ],
  [
    "er zijn te weinig zones",
    (b) => {
      zones(b).features.length = 500;
    },
    /weinig zones/i,
  ],
  [
    "een zone heeft een onbekende vorm",
    (b) => {
      zones(b).features[1].geometry.type = "LineString";
    },
    /vorm/i,
  ],
  [
    "een cirkel heeft geen straal",
    (b) => {
      delete zones(b).features[0].geometry.extent;
    },
    /straal/i,
  ],
  [
    "de uitgiftedatum ontbreekt",
    (b) => {
      delete zones(b).metadata.issued;
    },
    /datum/i,
  ],
  [
    "de ingangsdatum ontbreekt",
    (b) => {
      delete zones(b).metadata.validFrom;
    },
    /datum/i,
  ],
  [
    "het bestand geldt nog niet",
    (b) => {
      zones(b).metadata.validFrom = new Date(Date.now() + 864e5).toISOString();
    },
    /geldt pas vanaf/i,
  ],
  [
    "het bestand is verlopen",
    (b) => {
      zones(b).metadata.validTo = new Date(Date.now() - 864e5).toISOString();
    },
    /gold tot/i,
  ],
  [
    "de uitgiftedatum ligt in de toekomst",
    (b) => {
      zones(b).metadata.issued = new Date(Date.now() + 864e5).toISOString();
    },
    /toekomst/i,
  ],
  [
    "lengte- en breedtegraad zijn omgewisseld",
    (b) => {
      for (const { geometry: g } of zones(b).features) if (g.type === "Point") g.coordinates.reverse();
    },
    /buiten Nederland/i,
  ],
  [
    "een punt van een vlak ligt buiten Nederland",
    (b) => {
      zones(b).features[1].geometry.coordinates[0][1] = [52, 5.2];
    },
    /buiten Nederland/i,
  ],
  [
    "een vlak heeft geen rand",
    (b) => {
      zones(b).features[1].geometry.coordinates = [[]];
    },
    /rand/i,
  ],
  [
    "de straal staat in kilometers",
    (b) => {
      for (const { geometry: g } of zones(b).features) if (g.extent) g.extent.radius /= 1000;
    },
    /straal/i,
  ],
  [
    "de hoogte-eenheid is onbekend",
    (b) => {
      zones(b).features[1].geometry.layer.uom = "FT";
    },
    /eenheid/i,
  ],
  [
    "de hoogte ontbreekt",
    (b) => {
      delete zones(b).features[1].geometry.layer.lower;
    },
    /hoogte/i,
  ],
  [
    "een luchthaven is niet meer verboden",
    (b) => {
      zones(b).features.splice(2, 1);
    },
    /Schiphol/,
  ],
  [
    "een natuurgebied ligt buiten Nederland",
    (b) => {
      b.natura2000.body.features[0].geometry = {
        type: "Polygon",
        coordinates: [gebied.coordinates[0].map(([x, y]) => [y, x])],
      };
    },
    /buiten Nederland/i,
  ],
  [
    "de einddatum ontbreekt",
    (b) => {
      delete zones(b).metadata.validTo;
    },
    /datum/i,
  ],
  [
    "de landsgrens is leeg",
    (b) => {
      b.landgebied.body.features = [];
    },
    /landsgrens/i,
  ],
  [
    "de bron geeft een foutpagina",
    (b) => {
      b["fileid=20"].status = 503;
    },
    /503/,
  ],
];
for (const [naam, verander, melding] of WEIGER)
  test(`weigert en bewaart de vorige zones: ${naam}`, async (t) => {
    const bron = await geldigeBron();
    verander(bron);
    const r = await haalOp(t, bron);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, melding);
    assert.equal(r.zonesbestand, OUD);
    assert.equal(r.natuurbestand, OUD_NATUUR);
    assert.deepEqual(r.bestanden.sort(), ["natuur.json", "zones.json"]);
  });

const OUDSTE = "2026-11-18T11:12:17Z",
  LAATSTE = "2026-11-19T08:13:03Z",
  laatste = (b) => b["amazonaws.com/"].body;
// [wat er gebeurt, hoe de bronnen veranderen, welk bestand telt, van welke site, melding over de andere]
const KIES = [
  ["beide sites werken: het laatst uitgegeven bestand telt", () => {}, LAATSTE, NIEUW],
  [
    "ook als de andere site het nieuwste heeft",
    (b) => {
      laatste(b).metadata.issued = "2026-11-17T08:00:00Z";
    },
    OUDSTE,
    "luchtvaartindetoekomst.nl",
  ],
  [
    "de datum telt, niet de tekst van de datum",
    (b) => {
      laatste(b).metadata.issued = "2026-11-18T12:00:00+02:00";
    },
    OUDSTE,
    "luchtvaartindetoekomst.nl",
  ],
  [
    "de eerste site valt uit",
    (b) => {
      b[NIEUW].status = 503;
    },
    OUDSTE,
    "luchtvaartindetoekomst.nl",
    /overgeslagen.*503/,
  ],
  [
    "de tweede site valt uit",
    (b) => {
      pagina(b).status = 503;
    },
    LAATSTE,
    NIEUW,
    /overgeslagen.*503/,
  ],
  [
    "het nieuwste bestand geldt nog niet",
    (b) => {
      laatste(b).metadata.validFrom = OVER_EEN_JAAR;
    },
    OUDSTE,
    "luchtvaartindetoekomst.nl",
    /geldt pas vanaf/,
  ],
  [
    "het nieuwste bestand klopt niet",
    (b) => {
      laatste(b).features.length = 10;
    },
    OUDSTE,
    "luchtvaartindetoekomst.nl",
    /weinig zones/,
  ],
  [
    "het nieuwste bestand is geen JSON",
    (b) => {
      b["amazonaws.com/"].body = "<html>";
    },
    OUDSTE,
    "luchtvaartindetoekomst.nl",
    /overgeslagen/,
  ],
  // Op deze server kan iedereen bestanden zetten: alleen de exacte host en map tellen.
  ...[
    ["een andere map", S3.replace("np-site", "np-site-nep")],
    ["een omweg naar een andere map", S3.replace("np-site/", "np-site/../nep/")],
    ["een andere regio", S3.replace("eu-west-1", "us-east-1")],
    ["een subdomein", S3.replace("//s3", "//nep.s3")],
    ["een andere poort", S3.replace(".com/", ".com:8443/")],
    ["geen https", S3.replace("https", "http")],
    ["een host die er alleen op lijkt", S3.replace(".com/", ".com.example/")],
  ].map(([wat, link]) => [
    `de link naar Amazon gebruikt ${wat}`,
    (b) => {
      b[NIEUW].body = b[NIEUW].body.replace(S3, link);
      b["zones.json"] = b["amazonaws.com/"];
    },
    OUDSTE,
    "luchtvaartindetoekomst.nl",
    /Onverwachte downloadhost/,
  ]),
];
for (const [naam, verander, uitgegeven, site, melding] of KIES)
  test(`kiest tussen de bronnen: ${naam}`, async (t) => {
    const bron = await tweeBronnen();
    verander(bron);
    const r = await haalOp(t, bron);
    assert.equal(r.status, 0, r.stderr);
    const { meta } = await r.lees("zones.json");
    assert.equal(Date.parse(meta.uitgegeven), Date.parse(uitgegeven));
    assert.ok(new URL(meta.bron).hostname.endsWith(site), meta.bron);
    if (melding) assert.match(r.stderr, melding);
    else assert.equal(r.stderr, "");
  });

test("beide sites vallen uit: de vorige zones blijven staan", async (t) => {
  const bron = await tweeBronnen();
  pagina(bron).status = bron[NIEUW].status = 503;
  const r = await haalOp(t, bron);
  assert.notEqual(r.status, 0);
  for (const site of [NIEUW, "luchtvaartindetoekomst.nl"]) assert.ok(r.stderr.includes(site), "noemt " + site);
  assert.deepEqual([r.zonesbestand, r.natuurbestand], [OUD, OUD_NATUUR]);
});

test("zet geen ouder bestand terug als de site met het nieuwste uitvalt", async (t) => {
  const bron = await tweeBronnen(),
    vorig = (uitgegeven) => ({ vorig: JSON.stringify({ meta: { uitgegeven }, zones: [] }) });
  bron[NIEUW].status = 503;
  const ouder = await haalOp(t, bron, vorig(LAATSTE));
  assert.notEqual(ouder.status, 0);
  assert.match(ouder.stderr, /ouder dan de vorige versie/);
  assert.equal(ouder.zonesbestand, vorig(LAATSTE).vorig);
  assert.equal((await haalOp(t, bron, vorig(OUDSTE))).status, 0, "hetzelfde bestand opnieuw ophalen mag");
});

test("weigert veel minder zones of natuurgebieden dan de vorige keer, tenzij je dat zelf toestaat", async (t) => {
  const leeg = (n) => Array.from({ length: n }, () => ({})),
    bron = await geldigeBron(),
    nu = zones(bron).features.length;
  const vorig = (n) => ({ vorig: JSON.stringify({ zones: leeg(n) }) }),
    natuur = { vorigeNatuur: JSON.stringify({ natura: leeg(2), grens: leeg(1) }) };
  const minder = await haalOp(t, bron, vorig(Math.ceil(nu / 0.9) + 1));
  assert.notEqual(minder.status, 0);
  assert.match(minder.stderr, /minder zones/i);
  assert.equal((await haalOp(t, bron, vorig(Math.floor(nu / 0.9)))).status, 0, "tot 10% minder mag");
  assert.match((await haalOp(t, bron, natuur)).stderr, /minder natuurgebieden/i);
  assert.equal((await haalOp(t, bron, { ...natuur, opties: ["--minder-mag"] })).status, 0);
});

test("een storing bij de natuurgebieden houdt nieuwe zones niet tegen", async (t) => {
  const vorigeNatuur = JSON.stringify({ natura: [{ naam: "Vorige", vlakken: [] }], grens: [[[]]] });
  for (const kapot of [{ status: 503, body: "" }, { body: "<html>storing</html>" }, { body: { features: [] } }]) {
    const r = await haalOp(t, { ...(await geldigeBron()), natura2000: kapot }, { vorigeNatuur });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /Bron overgeslagen: Natura 2000/);
    assert.ok((await r.lees("zones.json")).zones.length > 500, "de nieuwe zones zijn bewaard");
    assert.deepEqual(await r.lees("natuur.json"), JSON.parse(vorigeNatuur));
  }
});

test("vergelijkt met de zones uit het image als er nog geen vorige versie is", async (t) => {
  const r = await haalOp(t, await geldigeBron(), { vorig: "kapot" });
  assert.match(r.stderr, /minder zones/i);
});

test("een hoogte boven zeeniveau telt als vanaf de grond, zodat de zone niet wegvalt", async (t) => {
  const bron = await geldigeBron();
  zones(bron).features[1].geometry.layer.lowerReference = "AMSL";
  const r = await haalOp(t, bron);
  assert.equal(r.status, 0, r.stderr);
  assert.equal((await r.lees("zones.json")).zones[1].onder, 0);
});

test("een zone zonder naam krijgt een naam, zodat de app de uitleg kan tonen", async (t) => {
  const bron = await geldigeBron();
  zones(bron).features[0].properties.name = [];
  const r = await haalOp(t, bron);
  assert.equal(r.status, 0, r.stderr);
  assert.equal((await r.lees("zones.json")).zones[0].naam, "Naamloze zone");
});

test("een vreemde pagina laat het zoeken naar de link niet vastlopen", async (t) => {
  const bron = await geldigeBron(),
    begin = Date.now();
  pagina(bron).body = "<a ".repeat(600_000);
  assert.match((await haalOp(t, bron)).stderr, /link/i);
  assert.ok(Date.now() - begin < 5000);
});
