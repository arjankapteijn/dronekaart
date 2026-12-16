// Haalt de weersverwachting (KNMI via Open-Meteo) en de Kp-index (NOAA) op en maakt er één lijst met uren van.
import { json } from "./ophalen.js";

const OPEN_METEO = "https://api.open-meteo.com/v1/forecast";
const NOAA = "https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json";
// Onze korte naam en de naam bij Open-Meteo.
const WAARDEN = {
  temp: "temperature_2m",
  regen: "precipitation",
  kans: "precipitation_probability",
  zicht: "visibility",
  w10: "wind_speed_10m",
  w80: "wind_speed_80m",
  w100: "wind_speed_100m",
  w120: "wind_speed_120m",
  stoot: "wind_gusts_10m",
};
const DRIE_UUR = 10_800;
// Hoelang de app wacht, in milliseconden. De Kp-index is bijzaak en mag het weer niet ophouden.
const WACHT_WEER = 15_000;
const WACHT_KP = 5_000;
const opties = (wacht) => ({ referrerPolicy: "no-referrer", signal: AbortSignal.timeout(wacht) });

// Het zicht in het model springt per uur; neem daarom het laagste van dit uur en de buururen.
function laagsteZicht(zicht = [], i) {
  const buren = zicht.slice(Math.max(0, i - 1), i + 2).filter(Number.isFinite);
  return buren.length ? Math.min(...buren) : NaN;
}

async function haalKp() {
  const blokken = await json(NOAA, opties(WACHT_KP));
  return blokken.map((blok) => ({ van: Date.parse(`${blok.time_tag}Z`) / 1000, kp: Number(blok.kp) }));
}

// Geeft per uur de begintijd `t` (seconden) en de waarden. Wat ontbreekt is NaN en wordt zo 'onbekend'.
// De plek gaat afgerond op ongeveer 1 km naar Open-Meteo. NOAA krijgt geen plek.
export async function haalWeer({ lat, lon }) {
  const vraag = new URLSearchParams({
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    models: "knmi_seamless",
    timeformat: "unixtime",
    timezone: "GMT",
    forecast_hours: 36,
    hourly: Object.values(WAARDEN).join(),
  });
  const [weer, kp] = await Promise.all([
    json(`${OPEN_METEO}?${vraag}`, opties(WACHT_WEER)),
    haalKp().catch(() => []), // zonder Kp-index blijft het weer bruikbaar
  ]);
  const perUur = weer.hourly;
  if (!perUur?.time?.length) throw new Error("Het weerbericht is leeg");

  return perUur.time.map((t, i) => ({
    t,
    ...Object.fromEntries(Object.entries(WAARDEN).map(([naam, bron]) => [naam, perUur[bron]?.[i] ?? NaN])),
    zicht: laagsteZicht(perUur.visibility, i),
    kp: kp.find(({ van }) => t >= van && t < van + DRIE_UUR)?.kp ?? NaN,
  }));
}
