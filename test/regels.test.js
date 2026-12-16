// De beoordelingsregels: zones, weer en daglicht. Alleen openbare plekken.
import assert from "node:assert/strict";
import { test } from "node:test";
import { IMAGE, leesJson } from "../scripts/bron.js";
import * as DAGLICHT from "../public/daglicht.js";
import DRONES from "../public/drones.js";
import { inVlak } from "../public/meetkunde.js";
import * as R from "../public/regels.js";

const ZONES = await leesJson(IMAGE + "/zones.json"),
  NATUUR = await leesJson(IMAGE + "/natuur.json");
const dec = new Date("2026-12-16T12:00:00Z"),
  mei = new Date("2027-05-04T12:00:00Z");
const op = (lon, lat, k = {}) =>
  ZONES.zones
    .filter((z) => R.raakt(z, lon, lat))
    .map((z) => ({ id: z.id, naam: z.naam, ...R.zone(z, { sub: "A1", hoogte: 120, datum: dec, ...k }) }))
    .filter((z) => z.uitleg);
const niveau = (...a) => R.ergste(op(...a));
const goed = {
    temp: 15,
    regen: 0,
    kans: 0,
    zicht: 20000,
    w10: 10,
    w80: 12,
    w100: 13,
    w120: 14,
    stoot: 15,
    t: Date.parse("2026-12-16T11:00Z") / 1000,
    kp: 2,
  },
  d = DRONES.find((x) => x.id === "mini-4-pro"),
  w = (o) => R.ergste(R.weer({ ...goed, ...o }, d, 120));
const M = 60000,
  periode = (dag) => DAGLICHT.periode(new Date(dag + "T12:00:00Z")),
  lokaal = (dag) => Object.values(periode(dag)).map(DAGLICHT.klok);

test("zones: elke regeltekst wordt herkend en bekende plekken kloppen", () => {
  const soorten = {};
  for (const z of ZONES.zones) soorten[R.soort(z)] = (soorten[R.soort(z)] ?? 0) + 1;
  assert.equal(soorten.onbekend, undefined, "elke regeltekst wordt herkend");
  assert.equal(soorten.tegenstrijdig, undefined, "geen zone spreekt zichzelf tegen");
  assert.equal(soorten.voorwaarde, 6);
  assert.equal(soorten.max30, 46);
  assert.equal(niveau(5.1214, 52.0907), 0, "Domplein");
  assert.equal(niveau(4.7612, 52.3095), 2, "Schiphol");
  assert.ok(!op(4.7612, 52.3095).some((z) => /Zone 3/.test(z.naam)), "gat in zone 3 telt niet mee");
  assert.ok(
    op(4.8926, 52.3731).some((z) => z.id === "7.82" && z.niveau === 0),
    "Dam, december",
  );
  assert.ok(
    op(4.8926, 52.3731, { datum: mei }).some((z) => z.id === "7.82" && z.niveau === 2),
    "Dam, 4 mei",
  );
});

test("zones: korte, leesbare namen", () => {
  // Namen op het scherm: kort, herkenbaar en zonder ambtelijke omschrijving.
  for (const z of ZONES.zones.filter((x) => x.onder < 119)) {
    const n = R.naam(z);
    assert.ok(n && n.length <= 60, `te lang: ${n}`);
    assert.doesNotMatch(n, /bemand luchtverkeer|geografische zone|polygoon|; RPAS|undefined/, n);
  }
  for (const [lang, kort] of [
    ["CTR Zone 3 Lelystad polygoon1", "Luchthaven Lelystad (CTR-zone 3)"],
    ["Nabijheid van vliegveld voor bemand luchtverkeer EHKD DE KOOY CTR", "Luchthaven De Kooy"],
    ["TRAUMAHELIKOPTER landingsplaats DEN HAAG/Haga Ziekenhuis", "Landingsplaats traumahelikopter Den Haag"],
    ["Defensie oefengebied EHTSA 53 (Beekhuizerzand; RPAS)", "Defensie-oefengebied Beekhuizerzand (EHTSA 53)"],
    ["Een nieuwe soort zone", "Een nieuwe soort zone"],
  ])
    assert.equal(R.naam({ naam: lang }), kort);
});

test("zones: zone 3 rond een luchthaven mag, met voorwaarde", () => {
  // Zone 3 rond burgerluchthavens: open categorie toegestaan met voorwaarden (Regeling zonering onbemande luchtvaartuigen, artikel 3a).
  // Per zone een openbare plek erin, en een punt ongeveer 60 m binnen en 60 m buiten de buitengrens.
  for (const [id, wat, plek, binnen, buiten] of [
    ["7.97", "Lelystad, Raadhuisplein Zeewolde", [5.542, 52.33], [5.542, 52.3603], [5.542, 52.3614]],
    ["7.98", "Lelystad, ten westen van Dronten", [5.66, 52.52], [5.66, 52.5525], [5.66, 52.5536]],
    ["7.103", "Maastricht, Vrijthof", [5.6886, 50.849], [5.9105, 50.849], [5.9123, 50.849]],
    ["7.107", "Rotterdam, Markt Delft", [4.359, 52.0116], [4.359, 52.0804], [4.359, 52.0815]],
    ["7.111", "Schiphol, Grote Markt Haarlem", [4.6365, 52.3813], [4.5836, 52.3813], [4.5818, 52.3813]],
  ]) {
    for (const p of [plek, binnen]) {
      assert.equal(niveau(...p), 1, `${wat}: let op in zone 3`);
      assert.match(op(...p).find((z) => z.id === id).uitleg, /politie/, `${wat}: noemt de voorwaarde`);
    }
    assert.equal(niveau(...buiten), 0, `${wat}: geen zone net buiten de grens`);
  }
  assert.equal(niveau(4.6416, 52.3813), 2, "net over de binnengrens van zone 3 bij Schiphol begint zone 2");
});

test("zones: tegenstrijdige tekst en hoogtegrenzen", () => {
  // Versie 3.7 noemde zone 3 tegelijk verboden en open. Komt zo'n tekst terug, dan blijft het streng.
  const zone3 = ZONES.zones.find((z) => z.id === "7.111"),
    oud37 = {
      ...zone3,
      regel:
        "OPEN cat. vluchten zijn hier verboden SPEC cat. vluchten vereisen een privilege op de exploitatievergunning",
    };
  assert.equal(R.soort(oud37), "tegenstrijdig");
  assert.equal(R.zone(oud37, { sub: "A1", hoogte: 30, datum: dec }).niveau, 2);
  const laag = ZONES.zones.find((z) => z.id === "2.b"),
    zk = (s, h) => R.zone(laag, { sub: s, hoogte: h, datum: dec }).niveau;
  assert.deepEqual([zk("A1", 30), zk("A1", 40), zk("A2", 30), zk("A3", 30)], [1, 2, 1, 2]);
  assert.equal(
    R.zone(
      ZONES.zones.find((z) => z.id === "7.112"),
      { sub: "A1", hoogte: 120, datum: dec },
    ),
    null,
    "zone 4 begint boven 120 m",
  );
});

test("landsgrens", () => {
  const nl = (x, y) => NATUUR.grens.some((v) => inVlak(x, y, v));
  assert.ok(nl(5.12, 52.09) && nl(5.7, 50.85) && nl(4.8, 53.08));
  assert.ok(!nl(4.4, 51.22) && !nl(6.1, 50.78), "Antwerpen en Aken liggen buiten NL");
});

test("weer: limieten, en ontbrekende gegevens zijn nooit goed", () => {
  assert.equal(w({}), 0);
  assert.equal(w({ stoot: 30 }), 1);
  assert.equal(w({ stoot: 39 }), 2);
  assert.equal(w({ w120: 39 }), 2);
  assert.equal(w({ regen: 0.1 }), 2);
  assert.equal(w({ temp: -11 }), 2);
  assert.equal(w({ t: Date.parse("2026-12-16T20:00Z") / 1000 }), 2);
  assert.equal(w({ t: undefined }), 1);
  for (const v of ["temp", "regen", "kans", "zicht", "stoot", "kp", "w120"])
    assert.equal(w({ [v]: NaN }), 1, v + " ontbreekt: nooit goed");
  assert.equal(w({ w10: NaN, w80: NaN, w100: NaN, w120: NaN }), 1);
  assert.ok(Math.abs(R.windOp(goed, 45) - 11) < 1e-9);
});

test("afstand tot de rand van een zone", () => {
  const cirkel = { cirkel: [5, 52, 1000] },
    blok = {
      vlak: [
        [
          [5, 52],
          [5.01, 52],
          [5.01, 52.01],
          [5, 52.01],
          [5, 52],
        ],
      ],
    };
  assert.ok(Math.abs(R.afstandTot(cirkel, 5, 52.01) - 112) < 3);
  assert.equal(R.afstandTot(cirkel, 5, 52), 0);
  assert.ok(Math.abs(R.afstandTot(blok, 5.005, 52.011) - 111) < 2);
  assert.equal(R.afstandTot(blok, 5.005, 52.005), 0);
});

test("weer: Mavic Mini heeft eigen limieten", () => {
  const mini = DRONES.find((x) => x.id === "mavic-mini"),
    wm = (o) => R.ergste(R.weer({ ...goed, ...o }, mini, 30));
  assert.deepEqual(
    [wm({}), wm({ stoot: 22 }), wm({ stoot: 29 }), wm({ temp: 3 }), wm({ temp: -1 })],
    [0, 1, 2, 1, 2],
    "Mavic Mini: 8 m/s en 0 tot 40 graden",
  );
});

test("daglicht: gelijk aan de luchtvaartgids en het US Naval Observatory", () => {
  // 1. Tabel "Uniform daylight periods 2025" uit de luchtvaartgids (AIP GEN 2.7, LVNL), in UTC. De app mag hooguit een minuut strenger zijn, nooit ruimer.
  for (const [dag, van, tot] of [
    ["2025-01-01", "07:33", "15:54"],
    ["2025-02-15", "06:40", "17:09"],
    ["2025-03-29", "05:06", "18:24"],
    ["2025-03-30", "05:04", "18:26"],
    ["2025-03-31", "05:02", "18:27"],
    ["2025-06-21", "03:05", "20:19"],
    ["2025-09-15", "05:00", "18:09"],
    ["2025-10-25", "06:08", "16:40"],
    ["2025-10-26", "06:09", "16:38"],
    ["2025-12-12", "07:24", "15:43"],
    ["2025-12-21", "07:31", "15:45"],
  ]) {
    const p = periode(dag),
      a = (p.van - Date.parse(`${dag}T${van}Z`)) / M,
      b = (Date.parse(`${dag}T${tot}Z`) - p.tot) / M;
    assert.ok(
      (a === 0 || a === 1) && (b === 0 || b === 1),
      `${dag}: ${a} en ${b} minuten anders dan de luchtvaartgids`,
    );
  }
  // 2. Zonsopgang en zonsondergang van het US Naval Observatory voor 52 N 5 O, in UTC en op hele minuten. Ook het begin en einde van de burgerlijke schemering.
  for (const [dag, licht, op, onder, donker] of [
    ["2026-12-16", "07:02", "07:42", "15:29", "16:09"],
    ["2027-06-21", "02:31", "03:20", "20:04", "20:53"],
    ["2027-03-28", "04:51", "05:25", "18:06", "18:41"],
    ["2026-10-25", "05:47", "06:22", "16:25", "17:00"],
  ]) {
    const nul = Date.parse(dag + "T00:00Z"),
      bij = (t, uit) => assert.ok(Math.abs(uit - Date.parse(`${dag}T${t}Z`)) <= M, `${dag} ${t}`);
    bij(licht, DAGLICHT.moment(nul, -1, -6));
    bij(op, DAGLICHT.moment(nul, -1));
    bij(onder, DAGLICHT.moment(nul, 1));
    bij(donker, DAGLICHT.moment(nul, 1, -6));
  }
  // Nederlandse klok, ook op de dag voor en de dag van de wissel naar zomertijd en wintertijd.
  assert.deepEqual(["2026-12-16", "2027-06-21", "2027-03-27", "2027-03-28", "2026-10-24", "2026-10-25"].map(lokaal), [
    ["08:28", "16:43"],
    ["05:05", "22:18"],
    ["06:13", "19:19"],
    ["07:10", "20:21"],
    ["08:06", "18:42"],
    ["07:08", "17:40"],
  ]);
  // De dag wisselt om middernacht in Nederland, niet in UTC.
  assert.equal(DAGLICHT.periode(new Date("2027-06-20T22:30Z")).van, periode("2027-06-21").van);
  assert.equal(DAGLICHT.periode(new Date("2027-06-20T21:30Z")).van, periode("2027-06-20").van);
});

test("daglicht: oordeel net voor en net na elke grens", () => {
  for (const dag of ["2026-12-16", "2027-06-21", "2027-03-28", "2026-10-25"]) {
    const { van, tot } = periode(dag),
      UUR = 60 * M,
      heel = (ms) => Math.floor(ms / UUR) * UUR,
      n = (ms, nu = 0) => R.daglicht(ms / 1000, nu).niveau;
    assert.deepEqual([n(heel(van) - UUR), n(heel(van)), n(heel(van) + UUR)], [2, 1, 0], dag + ": uren rond het begin");
    assert.deepEqual([n(heel(tot) - UUR), n(heel(tot)), n(heel(tot) + UUR)], [0, 1, 2], dag + ": uren rond het einde");
    assert.deepEqual([n(heel(van), van - 1), n(heel(van), van)], [1, 0], dag + ": nu, net voor en op het begin");
    assert.deepEqual([n(heel(tot), tot - 1), n(heel(tot), tot)], [1, 2], dag + ": nu, net voor en op het einde");
    assert.deepEqual(
      [n(van - UUR), n(van - UUR + 1), n(van - 1), n(van), n(tot - UUR), n(tot - UUR + 1), n(tot - 1), n(tot)],
      [2, 1, 1, 0, 0, 1, 1, 2],
      dag + ": op de milliseconde",
    );
  }
  const om = (t, nu = 0) => R.daglicht(Date.parse(t) / 1000, nu);
  assert.equal(om("2026-12-16T07:00Z").waarde, "mag vanaf 08:28");
  assert.equal(om("2026-12-16T15:00Z").waarde, "land voor 16:43");
  assert.equal(om("2026-12-16T15:00Z").grens, "08:28 tot 16:43 uur");
  assert.match(om("2026-12-16T11:00Z").uitleg, /^Vliegen mag woensdag 16 december van 08:28 tot 16:43 uur/);
  assert.match(
    om("2026-12-16T20:00Z").uitleg,
    /Vliegen mag weer donderdag 17 december van/,
    "te laat: noem de volgende dag",
  );
  assert.match(
    om("2026-12-17T03:00Z").uitleg,
    /Vliegen mag weer donderdag 17 december van/,
    "te vroeg: noem dezelfde dag",
  );
  assert.match(om("2027-03-27T22:00Z").uitleg, /zondag 28 maart van 07:10/, "avond voor de zomertijd");
  assert.match(om("2026-10-24T21:00Z").uitleg, /zondag 25 oktober van 07:08/, "avond voor de wintertijd");
  for (const x of DRONES)
    assert.equal(
      R.ergste(R.weer({ ...goed, t: Date.parse("2026-12-16T20:00Z") / 1000 }, x, 30)),
      2,
      x.naam + ": in het donker nooit toegestaan",
    );
});
