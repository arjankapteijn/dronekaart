// Draait het echte ophaalscript als los proces, met een nagemaakte bron.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const HIER = import.meta.dirname, OUD = "window.ZONES=\"vorige goede versie\";\n";
const voorbeeld = (naam) => readFile(join(HIER, "voorbeeld", naam), "utf8");
const gebied = { type: "Polygon", coordinates: [[[5, 52], [5.1, 52], [5.1, 52.1], [5, 52.1], [5, 52]]] };

// Een geldige bron; elke test past daar één ding aan.
async function geldigeBron() {
  const zones = JSON.parse(await voorbeeld("zones.json"));
  // Het script weigert een verdacht klein bestand: vul aan tot boven de ondergrens.
  zones.features.push(...Array.from({ length: 500 }, () => structuredClone(zones.features[0])));
  return {
    "luchtvaartindetoekomst.nl": { body: await voorbeeld("pagina.html") },
    "fileid=20": { body: zones },
    "natura2000": { body: { features: [{ properties: { naam_n2k: "Voorbeeldgebied" }, geometry: gebied }] } },
    "landgebied": { body: { features: [{ geometry: { type: "MultiPolygon", coordinates: [gebied.coordinates] } }] } },
  };
}

async function haalOp(t, bron) {
  const map = await mkdtemp(join(tmpdir(), "dronekaart-"));
  t.after(() => rm(map, { recursive: true, force: true }));
  const nepbron = join(map, "nepbron.json"), data = join(map, "data");
  await mkdir(data);
  await writeFile(nepbron, JSON.stringify(bron));
  await writeFile(join(data, "zones.js"), OUD);
  const { status, stderr } = spawnSync(process.execPath, ["--import", pathToFileURL(join(HIER, "nepbron.mjs")).href, join(HIER, "../update-zones.mjs")],
    { encoding: "utf8", env: { PATH: process.env.PATH, DATA_DIR: data, NEPBRON: nepbron } });
  const lees = async (naam) => { const window = {}; new Function("window", await readFile(join(data, naam), "utf8"))(window); return window; };
  return { status, stderr, lees, bestanden: await readdir(data), zonesjs: await readFile(join(data, "zones.js"), "utf8") };
}

test("ontleedt cirkels, vlakken met gaten, voeten, taal en tijden", async (t) => {
  const r = await haalOp(t, await geldigeBron());
  assert.equal(r.status, 0, r.stderr);
  const { ZONES } = await r.lees("zones.js"), { NATUUR } = await r.lees("natuur.js");
  const [cirkel, vlak] = ZONES.zones;
  assert.deepEqual(cirkel.cirkel, [5.677222, 53.451667, 3000]);
  assert.equal(cirkel.naam, "Nabij vliegveld");
  assert.equal(cirkel.regel, "Hier niet toegestaan", "de Nederlandse tekst telt, ook als die niet vooraan staat");
  assert.equal(cirkel.tijden, false);
  assert.deepEqual([vlak.onder, vlak.boven], [305, 914], "voeten worden meters");
  assert.equal(vlak.vlak.length, 2, "het gat in de zone blijft bestaan");
  assert.deepEqual(vlak.vlak[0][0], [5.12346, 52]);
  assert.equal(vlak.tijden, true);
  assert.equal(ZONES.meta.geldigTot, "2027-12-31T23:59:59Z");
  assert.equal(NATUUR.natura[0].naam, "Voorbeeldgebied");
  assert.equal(NATUUR.grens.length, 1);
  assert.deepEqual(r.bestanden.sort(), ["natuur.js", "zones.js"], "geen tijdelijke bestanden over");
});

const zones = (b) => b["fileid=20"].body, pagina = (b) => b["luchtvaartindetoekomst.nl"];
// [wat er mis is, hoe de bron verandert, waar de foutmelding over moet gaan]
const WEIGER = [
  ["de JSON-link ontbreekt", (b) => { pagina(b).body = pagina(b).body.replace(/<p>.*JSON.*<\/p>/, ""); }, /link/i],
  ["de link wijst naar een andere host", (b) => { pagina(b).body = pagina(b).body.replaceAll("www.nieuwsienw.nl", "nieuwsienw.nl.example.com"); }, /host/i],
  ["de host lijkt alleen op de echte", (b) => { pagina(b).body = pagina(b).body.replaceAll("www.nieuwsienw.nl", "nepnieuwsienw.nl"); }, /host/i],
  ["er zijn te weinig zones", (b) => { zones(b).features.length = 500; }, /weinig zones/i],
  ["een zone heeft een onbekende vorm", (b) => { zones(b).features[1].geometry.type = "LineString"; }, /vorm/i],
  ["een cirkel heeft geen straal", (b) => { delete zones(b).features[0].geometry.extent; }, /straal/i],
  ["de uitgiftedatum ontbreekt", (b) => { delete zones(b).metadata.issued; }, /datum/i],
  ["de einddatum ontbreekt", (b) => { delete zones(b).metadata.validTo; }, /datum/i],
  ["de landsgrens is leeg", (b) => { b.landgebied.body.features = []; }, /landsgrens/i],
  ["de bron geeft een foutpagina", (b) => { b["fileid=20"].status = 503; }, /503/],
];
for (const [naam, verander, melding] of WEIGER)
  test(`weigert en bewaart de vorige zones: ${naam}`, async (t) => {
    const bron = await geldigeBron();
    verander(bron);
    const r = await haalOp(t, bron);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, melding);
    assert.equal(r.zonesjs, OUD);
    assert.deepEqual(r.bestanden, ["zones.js"]);
  });
