// Afstand tot wegen, spoor en hoogspanning. Alleen openbare plekken.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

globalThis.window = globalThis;
for (const f of ["regels.js", "infrastructuur.js", "data/infra.js"]) (0, eval)(await readFile(new URL("../public/" + f, import.meta.url), "utf8"));
const I = globalThis.INFRA, echt = I.lees(globalThis.INFRADATA);

// Rechte noord-zuidlijn op 5 graden oost, 52 graden noord; `oost` geeft een punt op zoveel meter ernaast.
const KX = 111320 * Math.cos((52 * Math.PI) / 180), oost = (m) => 5 + m / KX;
const ver = [[300000, 5300000, 10, 10]];
const nep = (soort, lijnen = [[500000, 5190000, 0, 20000]]) => I.lees({ lijnen: { ...Object.fromEntries(Object.keys(I.SOORTEN).map((s) => [s, ver])), [soort]: lijnen } });
const niveau = (infra, m, sub, onzeker) => Math.max(0, ...I.toets(infra, oost(m), 52, sub, onzeker).items.map((i) => i.niveau));

test("afstanden uit artikel 6 en 8, met marge", () => {
  // [soort, afstand A1/A2, afstand A3, marge, niveau]
  for (const [soort, a, a3, marge, n] of [["weg", 50, 150, 15, 2], ["spoor", 25, 150, 6, 2], ["spoortunnel", 25, 150, 6, 2], ["tram", 25, 150, 6, 1], ["hoogspanning", 150, 150, 25, 2], ["kabel", 150, 150, 10, 2]]) {
    const infra = nep(soort);
    for (const [sub, grens] of [["A1", a], ["A2", a], ["A3", a3]]) {
      for (const m of [0, grens - 1, grens + marge - 1]) assert.equal(niveau(infra, m, sub), n, `${soort} ${sub} op ${m} m`);
      assert.equal(niveau(infra, grens + marge + 2, sub), 0, `${soort} ${sub} net buiten de afstand`);
    }
  }
});

test("een punt midden op een hoogspanningsstation ligt op 0 m", () => {
  const blok = nep("station", [[499000, 5199000, 2000, 0, 0, 2000, -2000, 0, 0, -2000]]);
  assert.equal(I.afstand(blok, "station", 5, 52), 0);
  assert.equal(niveau(blok, 0, "A1"), 2);
});

test("onnauwkeurige gps geeft 'let op', geen verbod en geen groen", () => {
  assert.equal(niveau(nep("weg"), 100, "A1", 10), 0);
  assert.equal(niveau(nep("weg"), 100, "A1", 60), 1);
  assert.match(I.toets(nep("weg"), oost(100), 52, "A1", 60).items[0].uitleg, /Mogelijk te dichtbij/);
});

test("binnen de marge legt de tekst uit waarom het te dichtbij is", () => {
  assert.match(I.toets(nep("weg"), oost(58), 52, "A1").items[0].uitleg, /vanaf het midden/);
  assert.doesNotMatch(I.toets(nep("weg"), oost(30), 52, "A1").items[0].uitleg, /vanaf het midden/);
});

test("ontbrekende of onvolledige gegevens geven nooit groen", () => {
  assert.equal(niveau(null, 0, "A1"), 1);
  for (const kapot of [undefined, {}, { lijnen: {} }, { lijnen: { ...globalThis.INFRADATA.lijnen, kabel: [] } }]) assert.throws(() => I.lees(kapot), /ontbreken/);
});

const raakt = (lon, lat, sub) => I.toets(echt, lon, lat, sub).items.map((i) => i.naam);
test("openbare plekken met een bekende uitkomst", () => {
  assert.ok(raakt(5.1101, 52.0894, "A1").includes("Spoorlijn"), "Utrecht Centraal");
  assert.ok(I.afstand(echt, "weg", 4.9879, 52.1711) < 100, "A2 bij Breukelen");
  assert.ok(raakt(5.01, 52.335, "A1").includes("Hoogspanningslijn"), "hoogspanning bij Diemen");
  assert.ok(raakt(4.8926, 52.3731, "A3").includes("Spoorlijn in een tunnel"), "metro onder de Dam");
  assert.equal(I.toets(echt, 4.8926, 52.3731, "A1").items.every((i) => i.niveau === 1), true, "Dam: alleen een tramlijn, dus let op");
});
test("plekken zonder treffer", () => {
  for (const [naam, lon, lat] of [["Domplein", 5.1214, 52.0907], ["Kootwijkerzand", 5.776, 52.169], ["Brink Deventer", 6.1573, 52.2517]])
    for (const sub of ["A1", "A3"]) assert.deepEqual(raakt(lon, lat, sub), [], `${naam} ${sub}`);
  assert.match(I.toets(echt, 5.1214, 52.0907, "A1").dichtbij, /^spoorlijn op \d+ m/);
});

test("de gegevens passen bij een telefoon en zijn gedateerd", async () => {
  const { gzipSync } = await import("node:zlib");
  assert.ok(gzipSync(await readFile(new URL("../public/data/infra.js", import.meta.url))).length < 800 * 1024);
  assert.match(globalThis.INFRADATA.meta.wegen, /^\d{4}-\d\d-\d\d$/);
});
test("de serviceworker bewaart de nieuwe bestanden", async () => {
  const sw = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  for (const f of ["infrastructuur.js", "data/infra.js"]) assert.ok(sw.includes(`"${f}"`), f);
});
