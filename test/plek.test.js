// Wat geldt er op één plek? Met een klein, verzonnen landje van 1 bij 1 graad.
import assert from "node:assert/strict";
import { test } from "node:test";
import { beoordeelPlek, zonesOud } from "../public/plek.js";
import T from "../public/teksten.js";

const vierkant = (w, z, o, n) => [[[w, z], [o, z], [o, n], [w, n], [w, z]]]; // prettier-ignore
const NU = Date.parse("2026-12-16T12:00:00Z");
const keuze = (sub = "A1") => ({ sub, hoogte: 120, datum: new Date(NU) });
const meta = { opgehaald: new Date().toISOString(), geldigTot: "2999-12-31T00:00:00Z" };
const verboden = { id: "7", naam: "Testzone", regel: "Verboden", conditie: "", onder: 0, cirkel: [5.5, 52.5, 1000] };
const gegevens = { zones: [verboden], meta, natura: [], grens: [vierkant(5, 52, 6, 53)], infra: null };
const namen = (g, plek, sub) =>
  beoordeelPlek(g, { marge: 0, ...plek }, keuze(sub)).items.map((i) => [i.niveau, i.naam]);
const LIJNEN = [1, T.afstand.ontbreekt.naam]; // zonder lijnen is het nooit groen

test("in een zone, erbuiten en binnen de foutmarge van de gps", () => {
  assert.deepEqual(namen(gegevens, { lon: 5.5, lat: 52.5 }), [[2, "Testzone"], LIJNEN]);
  const ernaast = { lon: 5.5, lat: 52.5 + 1100 / 111320 };
  assert.deepEqual(namen(gegevens, ernaast), [LIJNEN]);
  assert.deepEqual(namen(gegevens, { ...ernaast, marge: 200 }), [[1, "Testzone"], LIJNEN]);
});
test("buiten de landsgrens en er vlak bij", () => {
  assert.deepEqual(namen(gegevens, { lon: 4.9, lat: 52.2 })[0], [2, T.plek.buitenland.naam]);
  assert.deepEqual(namen(gegevens, { lon: 5.0001, lat: 52.2 })[0], [1, T.plek.landsgrens.naam]);
});
test("natuur, bebouwing in A3 en oude zones geven 'let op'", () => {
  const plek = { lon: 5.2, lat: 52.2 };
  const natura = [{ naam: "Testbos", vlakken: [vierkant(5.1, 52.1, 5.3, 52.3)] }];
  assert.deepEqual(namen({ ...gegevens, natura }, plek), [[1, "Natura 2000: Testbos"], LIJNEN]);
  assert.deepEqual(namen(gegevens, plek, "A3"), [[1, T.plek.bebouwing.naam], LIJNEN]);
  const oud = { ...meta, opgehaald: "2020-01-01T00:00:00Z" };
  assert.deepEqual(namen({ ...gegevens, meta: oud }, plek), [[1, T.plek.verouderd.naam], LIJNEN]);
});
test("zones zijn oud na drie dagen of na de einddatum", () => {
  const met = (opgehaald, geldigTot = "2027-12-31T23:59:59Z") => zonesOud({ opgehaald, geldigTot }, NU);
  assert.equal(met("2026-12-14T12:00:00Z"), false);
  assert.equal(met("2026-12-13T11:00:00Z"), true);
  assert.equal(met("2026-12-16T11:00:00Z", "2026-12-15T00:00:00Z"), true);
});
