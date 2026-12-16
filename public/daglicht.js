// De daglichtperiode: alleen dan mag je in Nederland in de open categorie vliegen, met elke drone.
// Artikel 18, eerste lid, Besluit luchtverkeer 2014 verbiedt VFR-vluchten daarbuiten. Artikel 1 legt de periode vast:
// van 15 minuten voor zonsopgang tot 15 minuten na zonsondergang op 52°00' N 05°00' O, voor heel Nederland gelijk.
// https://wetten.overheid.nl/BWBR0035899 (gelezen in december 2026). Werkt zonder internet.
const RAD = Math.PI / 180,
  MIN = 60000,
  DAG = 86400000,
  NB = 52,
  OL = 5,
  MARGE = 15;
const dagVan = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Amsterdam",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const uurMinuut = new Intl.DateTimeFormat("nl-NL", {
  timeZone: "Europe/Amsterdam",
  hour: "2-digit",
  minute: "2-digit",
});

// Declinatie en tijdsvereffening (graden) op een moment, volgens de formules van Meeus die ook NOAA gebruikt.
function zon(ms) {
  const T = (ms / DAG - 10957.5) / 36525;
  const L = 280.46646 + T * (36000.76983 + T * 0.0003032),
    M = (357.52911 + T * (35999.05029 - T * 0.0001537)) * RAD;
  const C =
    (1.914602 - T * 0.004817) * Math.sin(M) + (0.019993 - T * 0.000101) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const knoop = (125.04 - 1934.136 * T) * RAD,
    lengte = (L + C - 0.00569 - 0.00478 * Math.sin(knoop)) * RAD;
  const helling = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(knoop)) * RAD;
  const klim = Math.atan2(Math.cos(helling) * Math.sin(lengte), Math.cos(lengte)) / RAD;
  const verschil = ((((L - 0.0057183 - klim) % 360) + 540) % 360) - 180;
  return { decl: Math.asin(Math.sin(helling) * Math.sin(lengte)), verschil };
}
// Moment waarop de zon op de gegeven hoogte staat. kant: -1 ochtend, 1 avond.
function moment(middernacht, kant, hoogte = -0.833, nb = NB, ol = OL) {
  let t = middernacht + DAG / 2;
  for (let i = 0; i < 4; i++) {
    const { decl, verschil } = zon(t);
    const uurhoek =
      Math.acos(
        (Math.sin(hoogte * RAD) - Math.sin(nb * RAD) * Math.sin(decl)) / (Math.cos(nb * RAD) * Math.cos(decl)),
      ) / RAD;
    t = middernacht + (720 - 4 * (ol + verschil) + kant * 4 * uurhoek) * MIN;
  }
  return t;
}
// Begin en einde (ms) op de Nederlandse kalenderdag van `datum`. Afgerond naar de strenge kant op hele minuten.
function periode(datum) {
  const middernacht = Date.parse(dagVan.format(datum) + "T00:00:00Z");
  return {
    van: Math.ceil(moment(middernacht, -1) / MIN - MARGE) * MIN,
    tot: Math.floor(moment(middernacht, 1) / MIN + MARGE) * MIN,
  };
}
const klok = (ms) => uurMinuut.format(ms);
export { periode, moment, klok };
