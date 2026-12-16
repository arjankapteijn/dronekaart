// Start de echte server als los proces op een vaste testpoort.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { brotliDecompressSync, gunzipSync } from "node:zlib";

const WORTEL = join(import.meta.dirname, ".."),
  POORT = 8206;

async function start(map, opties = [], env = {}) {
  const kind = spawn(process.execPath, [...opties, join(map, "server/server.js")], {
    env: { PATH: process.env.PATH, PORT: POORT, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  kind.stdout.on("data", (d) => {
    log += d;
  });
  kind.stderr.on("data", (d) => {
    log += d;
  });
  await wachtTot(() => {
    if (kind.exitCode !== null) throw new Error("Server stopt meteen: " + log);
    return /draait/.test(log);
  });
  return async () => {
    const dicht = new Promise((ok) => kind.once("close", ok));
    kind.kill("SIGTERM");
    await dicht;
  };
}
async function wachtTot(klopt) {
  for (const eind = Date.now() + 10_000; Date.now() < eind; await new Promise((ok) => setTimeout(ok, 20)))
    if (await klopt()) return;
  throw new Error("Duurt te lang: " + klopt);
}
// Niet met fetch: die past paden als /../ aan en pakt gzip zelf uit.
const vraag = (path, { method = "GET", headers = {} } = {}) =>
  new Promise((ok, fout) => {
    request({ host: "127.0.0.1", port: POORT, path, method, headers }, async (r) => {
      ok({ status: r.statusCode, headers: r.headers, inhoud: Buffer.concat(await r.toArray()) });
    })
      .on("error", fout)
      .end();
  });

test("de app", async (t) => {
  t.after(await start(WORTEL));

  await t.test("geeft de pagina, de statuscontrole en alle iconen uit het manifest", async () => {
    const pagina = await vraag("/");
    assert.equal(pagina.status, 200);
    assert.match(pagina.headers["content-type"], /text\/html/);
    assert.deepEqual((await vraag("/index.html?bron=test")).inhoud, pagina.inhoud);
    assert.equal((await vraag("/healthz")).status, 200);
    const manifest = JSON.parse((await vraag("/manifest.webmanifest")).inhoud);
    assert.ok(manifest.icons.length);
    for (const { src } of manifest.icons)
      assert.equal((await vraag("/" + src)).headers["content-type"], "image/png", src);
  });

  await t.test("de serviceworker bewaart alles wat de app zonder internet nodig heeft", async () => {
    const versie = String((await vraag("/versie.js")).inhoud),
      bestanden = await readdir(join(WORTEL, "public"), { recursive: true });
    assert.match(versie, /VERSIE = "[0-9a-f]{12}"/);
    assert.ok(versie.includes('"./"'), "de pagina zelf");
    for (const f of bestanden.filter((f) => /\.(js|json|css|webmanifest)$/.test(f) && f !== "sw.js"))
      assert.ok(versie.includes(`"./${f}"`), f);
    for (const pad of JSON.parse(versie.match(/BESTANDEN = (.*);/)[1]))
      assert.equal((await vraag(pad.slice(1))).status, 200, pad);
  });

  await t.test("de pagina haalt alle modules tegelijk op", async () => {
    const pagina = String((await vraag("/")).inhoud),
      modules = (await readdir(join(WORTEL, "public"))).filter((f) => /\.js$/.test(f) && !/^(app|sw)\.js$/.test(f)),
      vooraf = [...pagina.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(vooraf.sort(), modules.sort());
  });

  await t.test("geeft niets buiten public/", async () => {
    for (const pad of [
      "/package.json",
      "/server/server.js",
      "/../package.json",
      "/%2e%2e/package.json",
      "/data/../../package.json",
      "/..%2fpackage.json",
      "/.git/config",
      "/bestaat-niet",
    ])
      assert.equal((await vraag(pad)).status, 404, pad);
  });

  await t.test("weigert andere methodes dan GET en HEAD", async () => {
    assert.equal((await vraag("/", { method: "POST" })).status, 405);
    const head = await vraag("/", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(head.inhoud.length, 0);
  });

  await t.test("stuurt beveiligingsheaders mee, ook bij een 404", async () => {
    for (const pad of ["/", "/bestaat-niet"]) {
      const { headers } = await vraag(pad);
      const csp = Object.fromEntries(
        headers["content-security-policy"].split(";").map((r) => r.trim().split(/\s+(.*)/s)),
      );
      assert.equal(csp["default-src"], "'none'", pad);
      assert.equal(csp["script-src"], "'self'", pad);
      assert.equal(csp["frame-ancestors"], "'none'", pad);
      assert.equal(headers["x-content-type-options"], "nosniff", pad);
    }
  });

  await t.test("comprimeert als de browser dat kan, met dezelfde inhoud", async () => {
    const gewoon = await vraag("/data/zones.json"),
      gz = await vraag("/data/zones.json", { headers: { "Accept-Encoding": "gzip" } });
    assert.equal(gewoon.headers["content-encoding"], undefined);
    assert.equal(gz.headers["content-encoding"], "gzip");
    assert.deepEqual(gunzipSync(gz.inhoud), gewoon.inhoud);
    assert.deepEqual(gewoon.inhoud, await readFile(join(WORTEL, "public/data/zones.json")));
    // Brotli is pas even na de start klaar.
    let br;
    await wachtTot(async () => {
      br = await vraag("/data/zones.json", { headers: { "Accept-Encoding": "gzip, br" } });
      return br.headers["content-encoding"] === "br";
    });
    assert.deepEqual(brotliDecompressSync(br.inhoud), gewoon.inhoud);
    assert.ok(br.inhoud.length < gz.inhoud.length);
  });

  await t.test("stuurt een ongewijzigd bestand niet opnieuw", async () => {
    const { etag } = (await vraag("/app.js")).headers;
    const zelfde = await vraag("/app.js", { headers: { "If-None-Match": etag } });
    assert.equal(zelfde.status, 304);
    assert.equal(zelfde.inhoud.length, 0);
    assert.equal((await vraag("/app.js", { headers: { "If-None-Match": '"oud"' } })).status, 200);
  });
});

test("een mislukte verversing laat de laatste goede zones staan, een latere poging lukt weer", async (t) => {
  // Kopie van de server met een nep-ophaalscript dat doet wat in stap.json staat.
  const map = await mkdtemp(join(tmpdir(), "dronekaart-")),
    data = join(map, "volume"),
    stap = join(map, "stap.json");
  t.after(() => rm(map, { recursive: true, force: true }));
  await Promise.all([
    mkdir(join(map, "public/data"), { recursive: true }),
    mkdir(join(map, "scripts")),
    mkdir(data),
    cp(join(WORTEL, "server"), join(map, "server"), { recursive: true }),
    cp(join(WORTEL, "package.json"), join(map, "package.json")),
  ]);
  await Promise.all(["zones.json", "natuur.json"].map((n) => writeFile(join(map, "public/data", n), "uit het image")));
  await writeFile(
    join(map, "scripts/zones.js"),
    `
    import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
    const { inhoud, code } = JSON.parse(readFileSync(${JSON.stringify(stap)}));
    for (const n of ["zones.json", "natuur.json"]) writeFileSync(process.env.DATA_DIR + "/" + n, inhoud);
    appendFileSync(${JSON.stringify(stap + ".log")}, inhoud + "\\n");
    process.exitCode = code;`,
  );
  // De server wacht een uur of een dag tot de volgende poging; hier hooguit 50 ms.
  const snel = join(map, "snel.js");
  await writeFile(snel, "const echt = setTimeout; globalThis.setTimeout = (f, ms) => echt(f, Math.min(ms, 50));");
  const doe = (inhoud, code) => writeFile(stap, JSON.stringify({ inhoud, code }));
  const pogingen = async (inhoud) =>
    (await readFile(stap + ".log", "utf8").catch(() => "")).split("\n").filter((r) => r === inhoud).length;
  const zones = async () => String((await vraag("/data/zones.json")).inhoud);

  await doe("kapot", 1);
  t.after(await start(map, ["--import", snel], { DATA_DIR: data }));
  await wachtTot(async () => (await pogingen("kapot")) >= 2);
  assert.equal(await zones(), "uit het image");

  const versie = async () => String((await vraag("/versie.js")).inhoud);
  const eerst = await versie();
  await doe("vers", 0);
  await wachtTot(async () => (await zones()) === "vers");
  assert.equal(await versie(), eerst, "nieuwe zones zijn geen nieuwe versie van de app");

  await doe("weer kapot", 1);
  await wachtTot(async () => (await pogingen("weer kapot")) >= 2);
  assert.equal(await zones(), "vers");
});
