// Gebruikt de geïnstalleerde Chrome, zodat er geen aparte browser gedownload hoeft te worden.
import { defineConfig } from "@playwright/test";

const POORT = 8206;
export default defineConfig({
  testDir: "test/browser",
  outputDir: "node_modules/.cache/playwright",
  forbidOnly: !!process.env.CI,
  reporter: "list",
  timeout: 20_000,
  use: {
    channel: "chrome",
    baseURL: `http://127.0.0.1:${POORT}`,
    locale: "nl-NL",
    timezoneId: "Europe/Amsterdam",
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  // "app" gebruikt nepantwoorden; "bron" gaat echt het internet op en hoort niet in de gewone CI.
  projects: [
    { name: "app", testMatch: ["app.spec.js", "infrastructuur.spec.js", "storing.spec.js", "versie.spec.js"] },
    { name: "bron", testMatch: "bron.spec.js" },
  ],
  webServer: {
    command: "node server/server.js",
    url: `http://127.0.0.1:${POORT}/healthz`,
    env: { PORT: String(POORT) },
    reuseExistingServer: false,
  },
});
