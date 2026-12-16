import { expect, PLEK, staOp, test, verwachtNiveau } from "./nep.js";

// De regel 'Plek' in het oordeel.
const plek = (page) => page.locator("dt", { hasText: "Plek" }).locator("+ dd");

test("zonder gegevens over wegen, spoor en hoogspanning: nooit groen, daarna hersteld", async ({ page, context }) => {
  await context.route("**/data/infra.json", (route) =>
    route.fulfill({ status: 404, contentType: "text/plain", body: "Niet gevonden" }),
  );
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await expect(plek(page)).toContainText("Wegen, spoor en hoogspanning niet gecontroleerd");
  await verwachtNiveau(page, 1);
  // Een nieuw gekozen punt laadt het bestand opnieuw.
  await context.unroute("**/data/infra.json");
  await page.locator("#hier").click();
  await verwachtNiveau(page, 0);
});

test("Utrecht Centraal: niet vliegen boven het spoor, met bronvermelding", async ({ page, context }) => {
  await staOp(context, { latitude: 52.0894, longitude: 5.1101 });
  await page.goto("/");
  await verwachtNiveau(page, 2);
  await expect(plek(page)).toContainText("Spoorlijn");
  await expect(page.locator(".leaflet-control-attribution")).toContainText("OpenStreetMap");
  await expect(page.locator("footer")).toContainText("OpenStreetMap-bijdragers");
});

test("legenda: lijnen per soort uit te zetten, het oordeel verandert niet", async ({ page, context }) => {
  await staOp(context, { latitude: 52.0894, longitude: 5.1101 });
  await page.goto("/");
  await verwachtNiveau(page, 2);
  // De kaart tekent op een canvas: tel de bijna zwarte, niet doorzichtige beeldpunten.
  const zwart = () =>
    page.locator(".leaflet-overlay-pane canvas").evaluate((c) => {
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 150 && d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) n++;
      return n;
    });
  await expect.poll(zwart).toBeGreaterThan(1000);
  const vak = page.getByLabel("Spoor en tram");
  if (!(await vak.isVisible())) await page.locator("#legenda summary").click();
  await vak.uncheck();
  await expect.poll(zwart).toBeLessThan(50);
  await verwachtNiveau(page, 2);
});
