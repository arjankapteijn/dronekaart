// Gedeeld door de ophaalscripts: downloaden, bewaren en lijnen vereenvoudigen.
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { schaal, totStuk } from "../public/meetkunde.js";

export const IMAGE = join(import.meta.dirname, "../public/data");
// Is een bron echt kleiner geworden? Controleer dat zelf en draai het script met --minder-mag.
export const minderMag = process.argv.includes("--minder-mag");

// Volgt geen doorverwijzingen, anders bepaalt een andere host de gegevens, en breekt af boven maxMB.
// Geeft de stukken een voor een door.
export async function* haal(url, maxMB, opties = {}) {
  const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(120_000), ...opties });
  if (!r.ok) throw new Error(`${r.status} bij ${url}`);
  let bytes = 0;
  for await (const deel of r.body) {
    if ((bytes += deel.length) > maxMB * 1e6) throw new Error(`Antwoord te groot (meer dan ${maxMB} MB) bij ${url}`);
    yield deel;
  }
}
export const haalTekst = async (...a) => Buffer.concat(await Array.fromAsync(haal(...a))).toString("utf8");
export const haalJson = async (...a) => JSON.parse(await haalTekst(...a));

export const leesJson = async (pad) => JSON.parse(await readFile(pad, "utf8"));
// Eerst naar een tijdelijk bestand, zodat bezoekers nooit een half bestand krijgen.
export async function bewaar(pad, data) {
  await writeFile(pad + ".tmp", JSON.stringify(data) + "\n", { mode: 0o644 });
  await rename(pad + ".tmp", pad);
}
// Een bron die ineens veel kleiner is, klopt meestal niet.
export function controleerAantal(wat, nu, eerder = 0, mag = minderMag) {
  if (nu < eerder * 0.9 && !mag)
    throw new Error(`Veel minder ${wat} dan in de vorige versie (${nu} in plaats van ${eerder}); niet overgenomen.`);
}

// Graden naar meters en terug, met het midden van Nederland als maat.
const [KX, KY] = schaal(52.2);
export const naarMeters = (lijn) => lijn.map(([x, y]) => [x * KX, y * KY]);
export const naarGraden = (lijn) => lijn.map(([x, y]) => [x / KX, y / KY]);
// Douglas-Peucker; punten en tolerantie in meters. Een ring heeft gelijke eindpunten en wordt daarom eerst op het verste punt gesplitst.
export function vereenvoudig(p, tol) {
  const houd = new Uint8Array(p.length),
    n = p.length - 1;
  let ver = 0,
    verD = -1;
  p.forEach((q, i) => {
    const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]);
    if (d > verD) {
      verD = d;
      ver = i;
    }
  });
  houd[0] = houd[ver] = houd[n] = 1;
  const stapel = [
    [0, ver],
    [ver, n],
  ];
  while (stapel.length) {
    const [a, b] = stapel.pop();
    let max = tol,
      k = -1;
    for (let i = a + 1; i < b; i++) {
      const d = totStuk(...p[i], ...p[a], ...p[b]);
      if (d > max) {
        max = d;
        k = i;
      }
    }
    if (k > 0) {
      houd[k] = 1;
      stapel.push([a, k], [k, b]);
    }
  }
  return p.filter((_, i) => houd[i]);
}
