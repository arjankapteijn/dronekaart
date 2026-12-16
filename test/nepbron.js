// Vooraf geladen met `node --import`: fetch leest uit het bestand NEPBRON in plaats van het internet.
import { readFileSync } from "node:fs";
const antwoorden = JSON.parse(readFileSync(process.env.NEPBRON, "utf8"));
globalThis.fetch = async (url, opties = {}) => {
  const deel = Object.keys(antwoorden).find((d) => String(url).includes(d));
  if (!deel) throw new Error("Geen nepantwoord voor " + url);
  const { status = 200, body, naar } = antwoorden[deel];
  // Net als de echte fetch: een doorverwijzing volgen, tenzij de aanroeper dat verbiedt.
  if (naar) {
    if (opties.redirect === "error") throw new TypeError("doorverwijzing geweigerd");
    return fetch(naar, opties);
  }
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
};
