// Vaste nepantwoorden voor weer, Kp-index en de plaatsenlijst. Al het andere verkeer naar buiten wordt geblokkeerd.
import { test as basis, expect } from "@playwright/test";

export const NU = new Date("2026-12-16T12:00:00Z");
// Openbare plekken met een bekend oordeel in de zonedata.
export const PLEK = {
  domplein: { latitude: 52.0907, longitude: 5.1214 }, // geen zone
  schiphol: { latitude: 52.3095, longitude: 4.7612 }, // verboden
  dwingeloo: { latitude: 52.834, longitude: 6.369 }, // Brink: hooguit 30 m
  aalsmeer: { latitude: 52.2624, longitude: 4.7604 }, // twee zones van dezelfde luchthaven
  deventer: { latitude: 52.2515, longitude: 6.1606 }, // Brink: geen zone, wel een op ongeveer 240 m
};

const UREN = 36;
const weer = ({ stoot, begin }) => {
  const vast = {
    temperature_2m: 15,
    precipitation: 0,
    precipitation_probability: 0,
    visibility: 20000,
    wind_speed_10m: 10,
    wind_speed_80m: 12,
    wind_speed_100m: 13,
    wind_speed_120m: 14,
    wind_gusts_10m: stoot,
  };
  const hourly = { time: Array.from({ length: UREN }, (_, i) => Date.parse(begin) / 1000 + i * 3600) };
  for (const [k, v] of Object.entries(vast)) hourly[k] = Array(UREN).fill(v);
  return { hourly };
};
const kp = Array.from({ length: 13 }, (_, i) => ({
  time_tag: new Date(NU.getTime() + i * 10_800_000).toISOString().slice(0, 19),
  kp: 2,
}));
// De plaatsenlijst van de app, met alleen de plekken hierboven.
const plaatsen = {
  gemeenten: [["Voorbeeld", "Utrecht"]],
  lijst: Object.entries(PLEK).map(([n, p]) => [
    n[0].toUpperCase() + n.slice(1),
    0,
    Math.round(p.longitude * 1e4),
    Math.round(p.latitude * 1e4),
    0,
  ]),
};

// Een leeg plaatje van 1 bij 1 als achtergrond van de kaart.
const TEGEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

export const test = basis.extend({
  // Elke test krijgt `nep`: pas de antwoorden aan en lees terug wat er naar buiten ging.
  nep: [
    async ({ context, page }, use) => {
      const nep = { offline: false, weerLukt: true, stoot: 15, begin: NU, verzoeken: [], storing: {} },
        fouten = [];
      await context.route(
        (url) => url.hostname !== "127.0.0.1",
        (route) => {
          const url = new URL(route.request().url());
          if (nep.offline) return route.abort("internetdisconnected");
          nep.verzoeken.push(url);
          if (nep.storing[url.hostname]) return nep.storing[url.hostname](route);
          if (url.hostname === "service.pdok.nl") return route.fulfill({ contentType: "image/png", body: TEGEL });
          if (url.hostname === "api.open-meteo.com")
            return nep.weerLukt ? route.fulfill({ json: weer(nep) }) : route.fulfill({ status: 503 });
          if (url.hostname === "services.swpc.noaa.gov") return route.fulfill({ json: kp });
          return route.abort();
        },
      );
      await context.route("**/data/plaatsen.json", (route) => route.fulfill({ json: plaatsen }));
      page.on("pageerror", (e) => fouten.push(e.message));
      page.on("console", (m) => {
        if (/content security policy/i.test(m.text())) fouten.push(m.text());
      });
      await page.clock.setFixedTime(NU);
      await use(nep);
      if (!nep.scriptfoutMag) expect(fouten, "geen scriptfouten of geblokkeerde onderdelen").toEqual([]);
    },
    { auto: true },
  ],
});

// 0 geen beperking, 1 let op, 2 niet vliegen.
export const verwachtNiveau = (page, n) =>
  expect(page.locator("#oordeel")).toHaveAttribute("data-niveau", n instanceof RegExp ? n : String(n));
export async function staOp(context, plek, accuracy = 10) {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ ...plek, accuracy });
}
export { expect };
