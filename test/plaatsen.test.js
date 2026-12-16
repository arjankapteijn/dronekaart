// De plaatsenlijst en het zoeken daarin. Alleen openbare plekken.
import assert from "node:assert/strict";
import { test } from "node:test";
import { IMAGE, leesJson } from "../scripts/bron.js";
import { inVlak } from "../public/meetkunde.js";
import { lees, zoek } from "../public/zoeken.js";
import { controleer, maakLijst, midden } from "../scripts/plaatsen.js";

const DATA = await leesJson(IMAGE + "/plaatsen.json");
const lijst = lees(DATA),
  eerste = (q) => {
    const [p] = zoek(lijst, q);
    return p && `${p.naam}, ${p.bij}`;
  };

test("de lijst in het image komt door de controle", () => controleer(DATA, DATA));
test("een kortere of verschoven lijst wordt geweigerd", () => {
  assert.throws(() => controleer({ ...DATA, lijst: DATA.lijst.slice(0, 500) }, null), /weinig plaatsen/);
  assert.throws(() => controleer(DATA, { lijst: Array(20000) }), /Veel minder/);
  assert.throws(
    () => controleer({ ...DATA, lijst: DATA.lijst.map(([n, g, x, y, ...r]) => [n, g, x + 1500, y, ...r]) }, null),
    /niet waar het hoort|Onjuiste plaats/,
  );
  assert.throws(
    () => controleer({ ...DATA, lijst: DATA.lijst.map(([n, g, x, y, ...r]) => [n, g, y, x, ...r]) }, null),
    /Onjuiste plaats/,
  );
});
test("zoeken: hoofdletters, accenten, oude en Friese namen, begin van een naam", () => {
  for (const [q, uit] of [
    ["LELYSTAD", "Lelystad, Flevoland"],
    ["amst", "Amsterdam, Noord-Holland"],
    ["den haag", "Den Haag, Zuid-Holland"],
    ["s-gravenhage", "Den Haag, Zuid-Holland"],
    ["den bosch", "'s-Hertogenbosch, Noord-Brabant"],
    ["ljouwert", "Leeuwarden, Fryslân"],
  ])
    assert.equal(eerste(q), uit, q);
});
test("zoeken: wijk met de plaats erbij, en plaatsen met dezelfde naam", () => {
  assert.equal(eerste("boswijk lelystad"), "Boswijk, Lelystad");
  assert.ok(zoek(lijst, "Hengelo").filter((p) => p.naam === "Hengelo").length >= 2);
  assert.deepEqual(zoek(lijst, "  "), []);
  assert.deepEqual(zoek(lijst, "xqzzy"), []);
});
test("het punt ligt altijd in de bebouwing, ook bij een hoefijzer", () => {
  const u = [
    [
      [5, 52],
      [5.09, 52],
      [5.09, 52.09],
      [5.06, 52.09],
      [5.06, 52.03],
      [5.03, 52.03],
      [5.03, 52.09],
      [5, 52.09],
      [5, 52],
    ],
  ];
  assert.ok(inVlak(...midden([u]), u));
});
test("een woonkern gaat voor het bedrijventerrein met dezelfde naam", () => {
  const vak = (x) => ({
    type: "Polygon",
    coordinates: [
      [
        [x, 52],
        [x + 0.01, 52],
        [x + 0.01, 52.01],
        [x, 52.01],
        [x, 52],
      ],
    ],
  });
  const uit = maakLijst(
    [
      { properties: { naamnl: "Dorp", typegebied: "industriekern", aantalinwoners: 900 }, geometry: vak(5.1) },
      { properties: { naamnl: "Dorp", typegebied: "woonkern", aantalinwoners: 100 }, geometry: vak(5.2) },
    ],
    [
      {
        naam: "Gemeente",
        vlakken: [
          [
            [
              [5, 51],
              [6, 51],
              [6, 53],
              [5, 53],
              [5, 51],
            ],
          ],
        ],
      },
    ],
  );
  assert.deepEqual(uit, [["Dorp", 0, 52050, 520050, 0]]);
});
