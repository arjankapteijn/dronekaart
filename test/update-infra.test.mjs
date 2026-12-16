// Controleert dat het ophaalscript verdachte gegevens over wegen, spoor en hoogspanning weigert.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { controleer } from "../update-infra.mjs";

const DATA = JSON.parse((await readFile(new URL("../public/data/infra.js", import.meta.url), "utf8")).replace(/^window\.INFRADATA=/, "").replace(/;\s*$/, ""));
const nu = Date.parse(DATA.meta.osm), met = (deel) => ({ ...DATA, ...deel }), lijnen = (deel) => met({ lijnen: { ...DATA.lijnen, ...deel } });
const weigert = (data, reden, vorig = null, opties = {}) => assert.throws(() => controleer(data, vorig, { nu, ...opties }), reden);

test("de gegevens in het image komen door de controle", () => controleer(DATA, DATA, { nu }));
test("een ontbrekende soort", () => weigert(lijnen({ kabel: [] }), /Gegevens ontbreken: kabel/));
test("veel minder dan verwacht", () => weigert(lijnen({ spoor: DATA.lijnen.spoor.slice(0, 500) }), /Onverwacht weinig spoor/));
test("ruim een tiende minder dan de vorige versie, tenzij dat mag", () => {
  // De vorige versie had duizenden kilometers weg meer: een lijn die steeds een graad heen en weer gaat.
  const vorig = lijnen({ weg: [...DATA.lijnen.weg, [0, 0, ...Array.from({ length: 100 }, (_, i) => [i % 2 ? 1e5 : -1e5, 0]).flat()]] });
  weigert(DATA, /Veel minder weg dan in de vorige versie/, vorig);
  controleer(DATA, vorig, { nu, minderMag: true });
});
test("omgewisselde lengte- en breedtegraden", () => weigert(lijnen({ tram: DATA.lijnen.tram.map((l) => l.map((_, i) => l[i ^ 1])) }), /buiten Nederland bij tram/));
test("verschoven gegevens: bekende plekken kloppen niet meer", () => {
  // Ruim een kilometer naar het oosten.
  for (const soort of ["weg", "spoor", "spoortunnel", "hoogspanning"]) {
    const [[x, ...rest], ...overig] = DATA.lijnen[soort];
    weigert(lijnen({ [soort]: [[x + 2000, ...rest], ...overig] }), new RegExp(`Geen ${soort} gevonden bij`));
  }
});
test("een peildatum die ontbreekt, te oud is of in de toekomst ligt", () => {
  for (const meta of [{}, { ...DATA.meta, osm: "" }, { ...DATA.meta, osm: "2026-01-01" }, { ...DATA.meta, wegen: "2030-01-01" }]) weigert(met({ meta }), /Peildatum/);
});
test("een lijn ver buiten Nederland, zoals een tram op Aruba", () => weigert(lijnen({ tram: [...DATA.lijnen.tram.slice(0, -1), [-7.5e6, -4e6, 100, 100]] }), /buiten Nederland bij tram/));
