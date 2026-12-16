// Afstand tot wegen, spoor en hoogspanning. Regeling onbemande luchtvaartuigen, artikel 6 en 8:
// https://wetten.overheid.nl/BWBR0044598/ (geldend vanaf 26 november 2026). Niveaus: zie regels.js.
import { inVlak, schaal, totLijn } from "./meetkunde.js";

// grens: verplichte afstand in meters per subcategorie. marge: de lijn is het midden van de weg of
// leiding en iets vereenvoudigd; dit telt op bij de grens, zodat de kaart nooit te ruim oordeelt.
const WEG = { A1: 50, A2: 50, A3: 150 }, SPOOR = { A1: 25, A2: 25, A3: 150 }, STROOM = { A1: 150, A2: 150, A3: 150 };
const SOORTEN = {
  weg: { naam: "Weg vanaf 80 km/u", grens: WEG, marge: 15, niveau: 2, extra: "Autosnelwegen en autowegen tellen altijd mee." },
  spoor: { naam: "Spoorlijn", grens: SPOOR, marge: 6, niveau: 2, extra: "Metro en sneltram tellen mee." },
  spoortunnel: { naam: "Spoorlijn in een tunnel", grens: SPOOR, marge: 6, niveau: 2, extra: "De regel geldt ook boven een tunnel." },
  tram: { naam: "Tramlijn", grens: SPOOR, marge: 6, niveau: 1, extra: "De wet zegt niet of een tram als spoor telt. Houd deze afstand aan." },
  hoogspanning: { naam: "Hoogspanningslijn", grens: STROOM, marge: 25, niveau: 2 },
  kabel: { naam: "Ondergrondse hoogspanningskabel", grens: STROOM, marge: 10, niveau: 1, extra: "De wet noemt geen uitzondering voor ondergrondse kabels. De uitleg van TenneT gaat alleen over bovengrondse lijnen." },
  station: { naam: "Hoogspanningsstation", grens: STROOM, marge: 10, niveau: 2 },
};

// Zet de verschillen uit data/infra.json om naar lijnen met [lengte, breedte] en een omhullende.
function lees(data) {
  const uit = {};
  for (const soort of Object.keys(SOORTEN)) {
    if (!data?.lijnen?.[soort]?.length) throw new Error("Gegevens ontbreken: " + soort);
    let x = 0, y = 0;
    uit[soort] = data.lijnen[soort].map((d) => {
      const p = []; let w = Infinity, z = Infinity, o = -Infinity, n = -Infinity;
      for (let i = 0; i < d.length; i += 2) {
        x += d[i]; y += d[i + 1];
        const a = x / 1e5, b = y / 1e5;
        p.push([a, b]); w = Math.min(w, a); o = Math.max(o, a); z = Math.min(z, b); n = Math.max(n, b);
      }
      return { p, w, z, o, n };
    });
  }
  return uit;
}

// Afstand in meters tot het dichtstbijzijnde object van een soort; Infinity als het verder is dan `straal`.
function afstand(infra, soort, lon, lat, straal = 5000) {
  const [kx, ky] = schaal(lat);
  let min = straal;
  for (const l of infra[soort]) {
    // Ligt de omhullende al verder weg, dan hoeft de lijn zelf niet bekeken te worden.
    if (Math.hypot(Math.max(l.w - lon, 0, lon - l.o) * kx, Math.max(l.z - lat, 0, lat - l.n) * ky) >= min) continue;
    if (soort === "station" && inVlak(lon, lat, [l.p])) return 0;
    min = Math.min(min, totLijn(lon, lat, l.p));
  }
  return min < straal ? min : Infinity;
}

const meters = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} km`);

// Oordeel op een punt. `onzeker` is de foutmarge van de gps in meters.
// Zonder gegevens komt er altijd een 'let op', dus nooit een groen oordeel.
function toets(infra, lon, lat, sub, onzeker = 0) {
  if (!infra) return { items: [{ naam: "Wegen, spoor en hoogspanning niet gecontroleerd", niveau: 1, uitleg: "De app heeft deze gegevens nog niet opgehaald. Controleer dit in GoDrone." }], dichtbij: "" };
  const items = [], rest = [];
  for (const [soort, s] of Object.entries(SOORTEN)) {
    const d = afstand(infra, soort, lon, lat), grens = s.grens[sub], over = d - grens - s.marge;
    if (over > onzeker) { if (d < Infinity) rest.push([d, s.naam.toLowerCase()]); continue; }
    const zeker = over <= 0;
    items.push({ naam: s.naam, niveau: zeker ? s.niveau : 1,
      uitleg: `${zeker ? "" : `Mogelijk ben je te dichtbij. Je locatie is nauwkeurig tot ongeveer ${Math.round(onzeker)} m. `}De afstand is ongeveer ${meters(d)}. In ${sub} moet dit minstens ${grens} m zijn.${zeker && d > grens ? ` De app telt ${s.marge} m extra, want de kaart meet vanaf het midden.` : ""}${s.extra ? " " + s.extra : ""}` });
  }
  rest.sort((a, b) => a[0] - b[0]);
  return { items, dichtbij: rest.slice(0, 3).map(([d, n]) => `${n} op ${meters(d)}`).join(", ") };
}

// Lijnen binnen een kaartuitsnede.
const inBeeld = (infra, soort, w, z, o, n) => infra[soort].filter((l) => l.o >= w && l.w <= o && l.n >= z && l.z <= n).map((l) => l.p);
export { SOORTEN, lees, afstand, toets, inBeeld };
