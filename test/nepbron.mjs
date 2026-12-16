// Vooraf geladen met `node --import`: fetch leest uit het bestand NEPBRON in plaats van het internet.
import { readFileSync } from "node:fs";
const antwoorden = JSON.parse(readFileSync(process.env.NEPBRON, "utf8"));
globalThis.fetch = async (url) => {
  const deel = Object.keys(antwoorden).find((d) => String(url).includes(d));
  if (!deel) throw new Error("Geen nepantwoord voor " + url);
  const { status = 200, body } = antwoorden[deel];
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
};
