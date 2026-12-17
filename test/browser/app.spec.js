import { expect, NU, PLEK, staOp, test, verwachtNiveau } from "./nep.js";

const opnieuw = (page) => page.locator("#oordeel").getByRole("button", { name: /opnieuw/i });
async function zoek(page, plaats) {
  await page.locator("#plaats").fill(plaats);
  await page.locator("#plaats").press("Enter");
}
// De echte zones, met een andere ophaaldatum.
const zonesVan = (context, opgehaald) =>
  context.route("**/data/zones.json", async (route) => {
    const r = await route.fetch(),
      zones = await r.json();
    zones.meta.opgehaald = opgehaald();
    await route.fulfill({ response: r, json: zones });
  });

test("locatie toegestaan: oordeel op je eigen plek, weer op een afgerond punt", async ({ page, context, nep }) => {
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await verwachtNiveau(page, 0);
  const { searchParams } = nep.verzoeken.find((u) => u.hostname === "api.open-meteo.com");
  expect([searchParams.get("latitude"), searchParams.get("longitude")]).toEqual(["52.09", "5.12"]);
  // De link naar GoDrone opent op dezelfde plek.
  await expect(page.locator("#oordeel a")).toHaveAttribute("href", "https://map.godrone.nl/#loc=52.09070,5.12140,15");
});

test("locatie geweigerd: uitleg, en de kaart aantikken werkt nog", async ({ page }) => {
  await page.goto("/");
  await page.locator("#hier").click();
  await expect(page.locator("#hier")).toBeEnabled();
  await expect(page.locator("#melding")).not.toBeEmpty();
  await expect(page.locator("#oordeel")).not.toHaveAttribute("data-niveau");
  await page.locator("#kaart").click();
  await verwachtNiveau(page, /[012]/);
});

test("zones van meer dan drie dagen oud: de app waarschuwt en is niet meer groen", async ({ page, context }) => {
  let dagen = 2;
  await staOp(context, PLEK.domplein);
  await zonesVan(context, () => new Date(NU.getTime() - dagen * 864e5).toISOString());
  await page.goto("/");
  await expect(page.locator("#versie")).toContainText("opgehaald op");
  await expect(page.locator("#verouderd")).toBeHidden();
  await verwachtNiveau(page, 0);
  dagen = 4;
  await page.reload();
  await expect(page.locator("#verouderd")).toBeVisible();
  await verwachtNiveau(page, 1);
});

test("onnauwkeurige locatie: waarschuwt voor een zone binnen de foutmarge", async ({ page, context }) => {
  await staOp(context, PLEK.deventer, 10);
  await page.goto("/");
  await verwachtNiveau(page, 0);
  await staOp(context, PLEK.deventer, 500);
  await page.reload();
  await verwachtNiveau(page, 1);
});

test("zoeken op plaats: Schiphol is verboden, Domplein niet", async ({ page }) => {
  await page.goto("/");
  await zoek(page, "Schiphol");
  await page.locator("#treffers").getByRole("button").click();
  await verwachtNiveau(page, 2);
  await zoek(page, "Domplein");
  await page.locator("#treffers").getByRole("button").click();
  await verwachtNiveau(page, 0);
});

test("oordeel: noemt een luchthaven met twee zones maar één keer", async ({ page }) => {
  await page.goto("/");
  await zoek(page, "Aalsmeer");
  await page.locator("#treffers").getByRole("button").click();
  await verwachtNiveau(page, 2);
  expect((await page.locator(".kop dd").first().innerText()).match(/luchthaven Schiphol/gi)).toHaveLength(1);
});

test("zoeken op plaats: de app zegt dat dit het midden is, tot je zelf een plek aantikt", async ({ page }) => {
  await page.goto("/");
  await zoek(page, "Domplein");
  await page.locator("#treffers").getByRole("button").click();
  await expect(page.locator("#melding")).toContainText("midden van Domplein");
  await page.locator("#kaart").click();
  await expect(page.locator("#melding")).toBeHidden();
});

test("zoeken: suggesties tijdens het typen, en de zoektekst gaat nergens heen", async ({ page, nep }) => {
  const naarBuiten = [];
  page.on("request", (r) => naarBuiten.push(decodeURIComponent(r.url()) + (r.postData() ?? "")));
  await page.goto("/");
  await page.locator("#plaats").pressSequentially("domp");
  await expect(page.locator("#treffers").getByRole("button")).toHaveText(/Domplein/);
  await zoek(page, "Voorbeeldstraat 29");
  await expect(page.locator("#treffers")).toContainText("Niets gevonden");
  expect(naarBuiten.filter((u) => /domp|voorbeeldstraat/i.test(u))).toEqual([]);
  expect(nep.verzoeken.filter((u) => u.hostname === "api.pdok.nl")).toEqual([]);
});

test("laden de zones niet, dan zegt de app dat", async ({ page, context, nep }) => {
  nep.scriptfoutMag = true;
  await context.route("**/data/zones.json", (route) => route.fulfill({ status: 503 }));
  await page.goto("/");
  await expect(page.locator("#oordeel")).toContainText("De app kan de zones niet ophalen");
});

test("A3: de app wijst op de afstand tot bebouwing en is nooit groen", async ({ page, context }) => {
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await verwachtNiveau(page, 0);
  await page.locator("#instelvak").evaluate((e) => {
    e.open = true;
  });
  await page.locator("#drone").selectOption("mavic-3-pro");
  await verwachtNiveau(page, 1);
  await expect(page.locator("#details")).toContainText("150 m van woon-");
  await page.locator("#a2").check();
  await verwachtNiveau(page, 0);
});

test("net buiten een natuurgebied of net binnen de landsgrens: let op", async ({ page, context }) => {
  // Een vierkant gebied en een grens op ongeveer 14 m van het Domplein.
  const { latitude: y, longitude: x } = PLEK.domplein,
    vak = (w, o) => [
      [
        [w, y - 0.1],
        [o, y - 0.1],
        [o, y + 0.1],
        [w, y + 0.1],
        [w, y - 0.1],
      ],
    ];
  await context.route("**/data/natuur.json", (route) =>
    route.fulfill({
      json: { natura: [{ naam: "Voorbeeld", vlakken: [vak(x + 0.0002, x + 0.1)] }], grens: [vak(x - 0.0002, x + 0.2)] },
    }),
  );
  await staOp(context, PLEK.domplein, 5);
  await page.goto("/");
  await verwachtNiveau(page, 1);
  await expect(page.locator("#details")).toContainText("Natura 2000: Voorbeeld");
  await expect(page.locator("#details")).toContainText("Vlak bij de landsgrens");
});

test("de app blijft open tot het donker is: het oordeel gaat mee", async ({ page, context, nep }) => {
  const later = async (tijd) => {
    await page.clock.setFixedTime(new Date(tijd));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  };
  nep.begin = "2026-12-16T15:00:00Z";
  await page.clock.setFixedTime(new Date("2026-12-16T15:30:00Z"));
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await expect(page.locator("#oordeel")).toContainText("Land voor 16:43");
  await verwachtNiveau(page, 1);
  await later("2026-12-16T15:50:00Z"); // zelfde uur, net te laat
  await expect(page.locator("#oordeel")).toContainText("Te donker");
  await verwachtNiveau(page, 2);
  const weer = () => nep.verzoeken.filter((u) => u.hostname === "api.open-meteo.com").length;
  expect(weer()).toBe(1);
  nep.begin = "2026-12-17T11:00:00Z";
  await page.clock.setFixedTime(new Date("2026-12-17T11:10:00Z"));
  await page.locator("#hoogte").evaluate((e) => {
    e.value = 60;
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await later("2026-12-17T11:10:00Z"); // een nieuw uur: ook nieuw weer
  await verwachtNiveau(page, 0);
  expect(weer()).toBe(2);
});

test("vlieghoogte aanpassen verandert het oordeel", async ({ page, context }) => {
  await staOp(context, PLEK.dwingeloo);
  await page.goto("/");
  await verwachtNiveau(page, 2);
  await page.locator("#hoogte").fill("30");
  await verwachtNiveau(page, 1);
});

test("te harde windstoten: niet vliegen, ook zonder zone", async ({ page, context, nep }) => {
  nep.stoot = 60;
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await verwachtNiveau(page, 2);
});

test("weer mislukt: nooit groen, en opnieuw proberen werkt", async ({ page, context, nep }) => {
  nep.weerLukt = false;
  await staOp(context, PLEK.domplein);
  await page.goto("/");
  await expect(opnieuw(page)).toBeVisible();
  await verwachtNiveau(page, 1);
  nep.weerLukt = true;
  await opnieuw(page).click();
  await verwachtNiveau(page, 0);
});

for (const width of [320, 390])
  test(`telefoon van ${width} px: geen horizontale scroll, oordeel in beeld`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    const breedte = () => page.evaluate(() => document.documentElement.scrollWidth);
    await page.goto("/");
    expect(await breedte()).toBeLessThanOrEqual(width);
    await zoek(page, "Schiphol");
    await page.locator("#treffers").getByRole("button").click();
    await verwachtNiveau(page, 2);
    await expect(page.locator("#uren")).toBeAttached();
    await expect(page.locator("#oordeel")).toBeInViewport();
    expect(await breedte()).toBeLessThanOrEqual(width);
  });

for (const width of [320, 390])
  test(`tekst op 200% past op ${width} px: niets steekt uit en niets schuift opzij`, async ({ page, nep }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = document.body.style.fontSize = "32px";
    });
    const past = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      // Ook binnen een vlak: gemeten op de tekst zelf, want die kan buiten zijn eigen element steken.
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll("#instelvak summary, .kop, #details > :not(#uren)")].flatMap((vak) => {
            const rand = vak.getBoundingClientRect().right + 1,
              tekst = document.createTreeWalker(vak, NodeFilter.SHOW_TEXT),
              uit = [],
              bereik = document.createRange();
            while (tekst.nextNode()) {
              bereik.selectNodeContents(tekst.currentNode);
              if (!tekst.currentNode.parentElement.closest(".sr") && bereik.getBoundingClientRect().right > rand)
                uit.push(tekst.currentNode.data);
            }
            return uit;
          }),
        ),
      ).toEqual([]);
    };
    await past();
    for (const [plaats, niveau, weerLukt] of [
      ["Domplein", 0, true],
      ["Schiphol", 2, true],
      ["Domplein", 1, false],
    ]) {
      nep.weerLukt = weerLukt;
      await zoek(page, plaats);
      await page.locator("#treffers").getByRole("button").click();
      await verwachtNiveau(page, niveau);
      await past();
    }
    await page.locator("#instelvak").evaluate((e) => {
      e.open = true;
    });
    await past();
  });

for (const width of [320, 390, 768, 834, 1440])
  test(`'Mijn locatie' staat naast het zoekveld en niets overlapt op ${width} px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/");
    const hier = page.getByRole("button", { name: "Mijn locatie" }),
      treffers = page.locator("#treffers"),
      melding = page.locator("#melding");
    const vak = (wat) => wat.boundingBox();
    // Alles wat los op de kaart ligt; onzichtbare onderdelen tellen niet mee.
    const overlap = () =>
      page.evaluate(() => {
        const v = ["#plaats", "#hier", "#treffers", "#melding", "#legenda", ".leaflet-control-zoom"]
          .map((q) => [q, document.querySelector(q)])
          .filter(([, e]) => e.offsetHeight && getComputedStyle(e).visibility !== "hidden")
          .map(([q, e]) => [q, e.getBoundingClientRect()]);
        return v.flatMap(([p, a], i) =>
          v
            .slice(i + 1)
            .filter(
              ([, b]) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1,
            )
            .map(([q]) => `${p} over ${q}`),
        );
      });
    const knop = await vak(hier),
      veld = await vak(page.locator("#zoek"));
    expect(knop.x).toBeGreaterThanOrEqual(veld.x + veld.width);
    expect(knop.x - veld.x - veld.width).toBeLessThanOrEqual(16);
    expect(Math.abs(knop.y - veld.y)).toBeLessThanOrEqual(1);
    expect(Math.min(knop.width, knop.height)).toBeGreaterThanOrEqual(44);
    expect(knop.x + knop.width).toBeLessThanOrEqual(width);
    for (const open of [false, true]) {
      await page.locator("#legenda").evaluate((e, o) => {
        e.open = o;
      }, open);
      expect(await overlap()).toEqual([]);
    }
    await zoek(page, "Schiphol");
    await expect(treffers.getByRole("button")).toBeVisible();
    expect(await overlap()).toEqual([]);
    expect((await vak(hier)).height).toBeCloseTo(knop.height, 0);
    // Geen toestemming: de treffers maken plaats voor de melding.
    await context.clearPermissions();
    await hier.click();
    await expect(melding).toContainText(/geen toestemming|niet bepalen/);
    await expect(treffers).toBeEmpty();
    await expect(hier).toBeEnabled();
    expect(await overlap()).toEqual([]);
  });

test("onnauwkeurige locatie: melding blijft staan tot je een plek aantikt", async ({ page, context }) => {
  await page.goto("/");
  await staOp(context, PLEK.domplein, 800);
  await page.getByRole("button", { name: "Mijn locatie" }).click();
  await expect(page.locator("#melding")).toContainText("onnauwkeurig: tot ongeveer 800 m");
  await page.locator("#kaart").click();
  await expect(page.locator("#melding")).toBeHidden();
});

test.describe("service worker", () => {
  test.use({ serviceWorkers: "allow" });
  const geinstalleerd = (page) => page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");

  test("offline: de zones werken, zonder weer nooit groen", async ({ page, context, nep }) => {
    await staOp(context, PLEK.schiphol);
    await page.goto("/");
    await geinstalleerd(page);
    nep.offline = true;
    await context.setOffline(true);
    expect(
      await page.evaluate(() =>
        fetch("/healthz").then(
          () => "bereikbaar",
          () => "offline",
        ),
      ),
    ).toBe("offline");
    await page.reload();
    await verwachtNiveau(page, 2);
    await staOp(context, PLEK.domplein);
    await page.reload();
    await expect(opnieuw(page)).toBeVisible();
    await verwachtNiveau(page, 1);
  });

  test("online: nieuwe zones gaan voor de bewaarde", async ({ page, context }) => {
    await page.goto("/");
    await geinstalleerd(page);
    const versie = page.locator("#versie"),
      eergisteren = /opgehaald op 14\sdec/;
    await expect(versie).toContainText("opgehaald op");
    await expect(versie).not.toContainText(eergisteren);
    await zonesVan(context, () => "2026-12-14T12:00:00Z");
    await page.reload();
    await expect(versie).toContainText(eergisteren);
  });
});

test("instellingen blijven bewaard na herladen, ook die van een eigen drone", async ({ page }) => {
  const open = () =>
    page.locator("#instelvak").evaluate((e) => {
      e.open = true;
    });
  const zet = { "#e-wind": "12.5", "#e-tmin": "-5", "#e-tmax": "35", "#hoogte": "60" };
  await page.goto("/");
  await open();
  await page.locator("#drone").selectOption("eigen");
  for (const [veld, waarde] of Object.entries(zet)) await page.locator(veld).fill(waarde);
  await page.locator("#e-sub").selectOption("A1");
  await page.reload();
  for (const [veld, waarde] of Object.entries({ ...zet, "#drone": "eigen", "#e-sub": "A1" }))
    await expect(page.locator(veld)).toHaveValue(waarde);
  await expect(page.locator("#dronefeit")).toHaveText(/Wind tot 45\skm\/u\. Subcategorie A1/);
});

test("bewaarde instellingen: oude vorm werkt, onmogelijke waarden worden de standaard", async ({ page }) => {
  const bewaar = (tekst) => page.evaluate((t) => localStorage.setItem("dronekaart", t), tekst);
  const klopt = async (verwacht) => {
    await page.reload();
    for (const [veld, waarde] of Object.entries(verwacht)) await expect(page.locator(veld)).toHaveValue(waarde);
  };
  await page.goto("/");
  await bewaar('{"drone":"mavic-3-pro","hoogte":50,"a2":true}');
  await klopt({ "#drone": "mavic-3-pro", "#hoogte": "50", "#e-wind": "10", "#e-sub": "A3" });
  await expect(page.locator("#a2")).toBeChecked();
  await bewaar('{"drone":"bestaat-niet","wind":"999","tmin":"","tmax":"warm","sub":"A9"}');
  await klopt({
    "#drone": "mini-4-pro",
    "#hoogte": "120",
    "#e-wind": "10",
    "#e-tmin": "0",
    "#e-tmax": "40",
    "#e-sub": "A3",
  });
  await bewaar("geen json");
  await klopt({ "#drone": "mini-4-pro", "#e-wind": "10" });
});
