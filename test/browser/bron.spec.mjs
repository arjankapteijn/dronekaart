// Controleert de echte bronnen. Draait wekelijks en nooit als voorwaarde voor publiceren.
import { expect, test } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WORTEL = join(import.meta.dirname, "../..");
test.describe.configure({ timeout: 180_000 });

test("dronezones: het ophaalscript en de regels kennen de actuele bron nog", () => {
  const data = mkdtempSync(join(tmpdir(), "dronekaart-"));
  try {
    const { status, stderr } = spawnSync(process.execPath, [join(WORTEL, "update-zones.mjs")], { env: { PATH: process.env.PATH, DATA_DIR: data }, encoding: "utf8" });
    expect(status, stderr).toBe(0);
    expect(stderr, "beide sites van het ministerie geven een bruikbaar bestand").not.toContain("Bron overgeslagen");
    const window = {};
    for (const bestand of [join(data, "zones.js"), join(data, "natuur.js"), join(WORTEL, "public/regels.js")])
      new Function("window", "globalThis", readFileSync(bestand, "utf8"))(window, window);
    const { ZONES, REGELS } = window;
    const onbekend = ZONES.zones.filter((z) => REGELS.soort(z) === "onbekend").map((z) => `${z.id}: ${z.regel}`);
    expect(onbekend, "elke regeltekst wordt herkend").toEqual([]);
    expect(Date.parse(ZONES.meta.geldigTot), "het zonebestand is nog geldig").toBeGreaterThan(Date.now());
    const niveau = (lon, lat) => REGELS.ergste(ZONES.zones.filter((z) => REGELS.raakt(z, lon, lat)).map((z) => REGELS.zone(z, { sub: "A1", hoogte: 120, datum: new Date("2026-12-16T12:00:00Z") })).filter(Boolean));
    expect(niveau(4.7612, 52.3095), "Schiphol blijft verboden").toBe(2);
  } finally { rmSync(data, { recursive: true, force: true }); }
});

test("plaatszoeker, weer en Kp-index: de app krijgt wat die verwacht", async ({ page }) => {
  const antwoord = (host) => page.waitForResponse((r) => new URL(r.url()).hostname === host, { timeout: 60_000 });
  await page.goto("/");
  await page.locator("#plaats").fill("Utrecht");
  await page.locator("#plaats").press("Enter");
  const weer = antwoord("api.open-meteo.com"), kp = antwoord("services.swpc.noaa.gov");
  await page.locator("#treffers").getByRole("button").first().click({ timeout: 30_000 });

  // De velden komen uit het verzoek van de app zelf, zodat deze lijst niet kan verouderen.
  const w = await weer, { hourly } = await w.json();
  for (const veld of new URL(w.url()).searchParams.get("hourly").split(",")) expect.soft(hourly[veld]?.[0], veld).toEqual(expect.any(Number));
  const nu = Date.now(), blok = (await (await kp).json()).find((k) => { const t = Date.parse(k.time_tag + "Z"); return nu >= t && nu < t + 10_800_000; });
  expect(Number(blok?.kp), "Kp-index voor dit moment").toBeGreaterThanOrEqual(0);
});
