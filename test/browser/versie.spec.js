// De app staat in de browser bewaard. Een nieuwe versie moet vanzelf binnenkomen, zonder oud en nieuw te mengen.
// Deze tests herstarten een eigen kopie van de server met gewijzigde bestanden, net als bij een nieuw image.
import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, PLEK, staOp, test as basis, verwachtNiveau } from "./nep.js";

const WORTEL = join(import.meta.dirname, "../..");
const POORT = 8207;
const URL = `http://127.0.0.1:${POORT}/`;

const test = basis.extend({
  // eslint-disable-next-line no-empty-pattern -- Playwright eist hier dit patroon
  server: async ({}, use) => {
    const map = await mkdtemp(join(tmpdir(), "dronekaart-"));
    for (const deel of ["server", "public", "package.json"])
      await cp(join(WORTEL, deel), join(map, deel), { recursive: true });
    let kind;
    const stop = async () => {
      const dicht = new Promise((ok) => kind.once("close", ok));
      kind.kill("SIGTERM");
      await dicht;
    };
    const start = async () => {
      kind = spawn(process.execPath, [join(map, "server/server.js")], {
        env: { PATH: process.env.PATH, PORT: POORT },
        stdio: ["ignore", "pipe", "inherit"],
      });
      await new Promise((ok) => kind.stdout.once("data", ok));
    };
    await start();
    await use({
      async nieuweVersie() {
        const pad = join(map, "public/teksten.js");
        await stop();
        await writeFile(pad, (await readFile(pad, "utf8")).replace("Andere drone", "Nieuwe tekst"));
        await start();
      },
    });
    await stop();
    await rm(map, { recursive: true, force: true });
  },
});
test.use({ serviceWorkers: "allow" });
// Een herstart en een nieuwe versie ophalen kost meer tijd dan een gewone test.
test.describe.configure({ timeout: 45_000 });

const geinstalleerd = (page) => page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
const opslag = (page) => page.evaluate(() => caches.keys());
const tekst = (page) => page.locator("#drone option").last();

test("komt vanzelf in beeld als je nog niets deed, en ruimt de oude op", async ({ page, server }) => {
  await page.goto(URL);
  await geinstalleerd(page);
  const [oud] = await opslag(page);
  await server.nieuweVersie();
  await page.reload();
  // De nieuwe versie haalt eerst alle bestanden op. Op een drukke testserver kan dat even duren.
  await expect(tekst(page)).toContainText("Nieuwe tekst", { timeout: 20_000 });
  await expect.poll(() => opslag(page)).toHaveLength(1);
  expect((await opslag(page))[0]).not.toBe(oud);
});

test("onderbreekt je niet als je al een plek hebt", async ({ page, context, server }) => {
  await page.goto(URL);
  await geinstalleerd(page);
  const [oud] = await opslag(page);
  await server.nieuweVersie();
  await staOp(context, PLEK.domplein);
  await page.reload();
  await verwachtNiveau(page, 0);
  await expect.poll(async () => (await opslag(page)).includes(oud)).toBe(false);
  await expect(tekst(page)).toContainText("Andere drone");
  await page.reload();
  await expect(tekst(page)).toContainText("Nieuwe tekst");
});

test("slecht bereik: de app wacht hooguit één keer 4 seconden", async ({ page, context, server }) => {
  expect(server).toBeTruthy();
  await page.goto(URL);
  await geinstalleerd(page);
  await context.route(URL + "**", () => {}); // de server geeft geen antwoord meer
  await page.reload();
  await expect(page.locator("#versie")).toContainText("opgehaald op", { timeout: 6_000 });
});
