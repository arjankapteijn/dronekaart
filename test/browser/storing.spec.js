// Wat doet de app als een externe dienst uitvalt, traag is of onzin geeft? Nooit groen zonder gegevens, en altijd uitleg.
import { expect, PLEK, staOp, test, verwachtNiveau } from "./nep.js";

const WEER = "api.open-meteo.com";
const KP = "services.swpc.noaa.gov";
const KAART = "service.pdok.nl";

const onbereikbaar = (route) => route.abort("connectionrefused");
const status = (code) => (route) => route.fulfill({ status: code, body: "storing" });
const html = (route) => route.fulfill({ contentType: "text/html", body: "<html>storing</html>" });
const json = (inhoud) => (route) => route.fulfill({ json: inhoud });
const stil = () => {}; // geeft nooit antwoord

const STORINGEN = {
  onbereikbaar,
  "limiet bereikt": status(429),
  serverfout: status(500),
  "geen JSON": html,
  "lege JSON": json({}),
};
const regel = (page, n) => page.locator("#oordeel dd").nth(n);

for (const [naam, storing] of Object.entries(STORINGEN)) {
  test(`weer, ${naam}: 'niet gecontroleerd' met een knop`, async ({ page, context, nep }) => {
    nep.storing[WEER] = storing;
    await staOp(context, PLEK.domplein);
    await page.goto("/");
    await expect(regel(page, 1)).toContainText("Niet gecontroleerd");
    await expect(page.locator("#oordeel button")).toBeVisible();
    await verwachtNiveau(page, 1);
  });
  test(`Kp-index, ${naam}: het weer blijft, de zonnestorm is onbekend`, async ({ page, context, nep }) => {
    nep.storing[KP] = storing;
    await staOp(context, PLEK.domplein);
    await page.goto("/");
    await expect(regel(page, 1)).toContainText("Zonnestorm (Kp) onbekend");
    await expect(page.locator("#details table")).toContainText("15 km/u");
    await verwachtNiveau(page, 1);
  });
}

test("Kp-index geeft geen antwoord: het weer wacht er hooguit 5 seconden op", async ({ page, context, nep }) => {
  nep.storing[KP] = stil;
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await expect(regel(page, 1)).toContainText("Zonnestorm (Kp) onbekend", { timeout: 8_000 });
});

test("weer geeft geen antwoord: na 15 seconden een melding en een knop", async ({ page, context, nep }) => {
  test.setTimeout(30_000);
  nep.storing[WEER] = stil;
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await verwachtNiveau(page, 1);
  await expect(regel(page, 1)).toContainText("Niet gecontroleerd", { timeout: 20_000 });
  await expect(page.locator("#oordeel button")).toBeVisible();
});

test("achtergrond van de kaart valt uit: uitleg, en het oordeel werkt", async ({ page, nep }) => {
  nep.storing[KAART] = onbereikbaar;
  await page.goto("/");
  await expect(page.locator("#kaartfout")).toBeVisible();
  await page.locator("#plaats").fill("Schiphol");
  await expect(page.locator("#kaartfout"), "de treffers gaan voor").toBeHidden();
  await page.locator("#treffers button").first().click();
  await verwachtNiveau(page, 2);
  delete nep.storing[KAART];
  await page.locator(".leaflet-control-zoom-in").click();
  await expect(page.locator("#kaartfout")).toHaveAttribute("hidden");
});

test("weer verbinding: de app haalt het weer vanzelf opnieuw op", async ({ page, context, nep }) => {
  nep.storing[WEER] = onbereikbaar;
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await expect(page.locator("#oordeel button")).toBeVisible();
  delete nep.storing[WEER];
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await verwachtNiveau(page, 0);
});

test("trage verbinding: wat je typt tijdens het laden, zoekt de app daarna alsnog op", async ({ page, context }) => {
  let laatDoor;
  const wacht = new Promise((klaar) => (laatDoor = klaar));
  await context.route("**/data/zones.json", async (route) => {
    await wacht;
    await route.continue();
  });
  await page.goto("/");
  await page.locator("#plaats").fill("Schiphol");
  laatDoor();
  await expect(page.locator("#treffers button").first()).toHaveText(/Schiphol/);
});
