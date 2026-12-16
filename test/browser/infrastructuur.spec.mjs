import { expect, PLEK, staOp, test, verwachtNiveau } from "./nep.mjs";

test("zonder gegevens over wegen, spoor en hoogspanning: nooit groen, daarna hersteld", async ({ page, context }) => {
  await context.route("**/data/infra.js", (route) => route.fulfill({ status: 404, contentType: "text/plain", body: "Niet gevonden" }));
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await expect(page.getByText("Spoor, hoogspanning en wegen niet gecontroleerd")).toBeVisible();
  await verwachtNiveau(page, 1);
  // Een nieuw gekozen punt laadt het bestand opnieuw.
  await context.unroute("**/data/infra.js");
  await page.locator("#hier").click();
  await verwachtNiveau(page, 0);
});

test("Utrecht Centraal: niet vliegen boven het spoor, met bronvermelding", async ({ page, context }) => {
  await staOp(context, { latitude: 52.0894, longitude: 5.1101 });
  await page.goto("/");
  await verwachtNiveau(page, 2);
  await expect(page.getByText("Spoorlijn", { exact: true })).toBeVisible();
  await expect(page.locator(".leaflet-control-attribution")).toContainText("OpenStreetMap");
  await expect(page.locator("footer")).toContainText("OpenStreetMap-bijdragers");
});
