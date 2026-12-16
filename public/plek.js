// Alles wat op één plek geldt: zones, landsgrens, natuur, bebouwing en lijnen. Niveaus: zie regels.js.
import { toets } from "./infrastructuur.js";
import { inVlak, totLijn } from "./meetkunde.js";
import { afstandTot, naam, raakt, zone } from "./regels.js";
import T, { zinnen } from "./teksten.js";

const DAG = 86_400_000;
// De randen van natuur en landsgrens zijn vereenvoudigd tot ongeveer 20 m.
const RANDFOUT = 20;

// Oude zones kunnen een nieuw verbod missen.
export const zonesOud = ({ opgehaald, geldigTot }, nu = Date.now()) =>
  (nu - Date.parse(opgehaald)) / DAG > 3 || nu > Date.parse(geldigTot);

function zonesOp({ zones }, { lon, lat, marge }, keuze) {
  const hier = [];
  const misschien = [];
  for (const z of zones) {
    const oordeel = zone(z, keuze);
    if (!oordeel) continue;
    const item = { id: z.id, naam: naam(z), ...oordeel };
    if (raakt(z, lon, lat)) hier.push(item);
    // De gps zit er soms naast: noem ook zones die binnen de foutmarge liggen.
    else if (marge && oordeel.niveau && afstandTot(z, lon, lat) <= marge) {
      const uitleg = zinnen(T.plek.misschien, T.locatie.goed(Math.round(marge)), oordeel.uitleg);
      misschien.push({ ...item, niveau: 1, uitleg });
    }
  }
  return [...hier, ...misschien];
}

// gegevens: { zones, meta, natura, grens, infra }. plek: { lat, lon, marge }, met de foutmarge van de gps in meters.
// Geeft de items van zwaar naar licht, en in `dichtbij` de lijnen die ver genoeg weg zijn.
export function beoordeelPlek(gegevens, plek, keuze) {
  const { lon, lat, marge } = plek;
  const speling = Math.max(marge, RANDFOUT);
  const erin = (vlak) => inVlak(lon, lat, vlak);
  const bijRand = (vlak) => vlak.some((ring) => totLijn(lon, lat, ring) <= speling);

  const items = [];
  if (!gegevens.grens.some(erin)) items.push({ niveau: 2, ...T.plek.buitenland });
  items.push(...zonesOp(gegevens, plek, keuze));
  if (gegevens.grens.some(erin) && gegevens.grens.some(bijRand)) items.push({ niveau: 1, ...T.plek.landsgrens });
  for (const gebied of gegevens.natura)
    if (gebied.vlakken.some((vlak) => erin(vlak) || bijRand(vlak)))
      items.push({ niveau: 1, ...T.plek.natura(gebied.naam) });
  if (keuze.sub === "A3") items.push({ niveau: 1, ...T.plek.bebouwing });
  if (zonesOud(gegevens.meta)) items.push({ niveau: 1, ...T.plek.verouderd });
  const lijnen = toets(gegevens.infra, lon, lat, keuze.sub, marge);
  items.push(...lijnen.items);
  return { items: items.sort((a, b) => b.niveau - a.niveau), dichtbij: lijnen.dichtbij };
}
