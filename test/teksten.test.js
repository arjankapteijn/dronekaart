// Bewaakt de vaste woorden: wat in de README onder 'Niet' staat, mag niet in de app voorkomen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { naam } from "../public/regels.js";

const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), "utf8");
const tabel = lees("README.md").split("| Gebruik | Niet |")[1].split("\n\n")[0].split("\n").slice(2);
const verboden = tabel.flatMap((rij) =>
  rij
    .split("|")[2]
    .split(",")
    .map((w) => w.trim()),
);
// Alleen een heel woord of het begin ervan: 'snelweg' vindt ook 'snelwegen', maar niet 'autosnelweg'.
const fout = (tekst) => verboden.filter((w) => new RegExp(`(?<![\\p{L}-])${w}`, "iu").test(tekst));

test("de test herkent een verkeerd woord", () => {
  assert.ok(verboden.length >= 9, "de woordenlijst in de README is leesbaar");
  assert.deepEqual(fout("Blijf weg van snelwegen. Autosnelwegen tellen mee."), ["snelweg"]);
});
test("de teksten van de app", () => assert.deepEqual(fout(lees("public/teksten.js")), []));
test("de vaste tekst van de pagina", () =>
  assert.deepEqual(
    fout(
      lees("public/index.html").replace(/<[^>]+>/g, (t) =>
        (t.match(/(?:aria-label|placeholder|content)="[^"]*"/g) ?? []).join(" "),
      ),
    ),
    [],
  ));
test("de namen van de zones", () => {
  for (const z of JSON.parse(lees("public/data/zones.json")).zones) assert.deepEqual(fout(naam(z)), [], naam(z));
});
