// Kleine webserver zonder dependencies. Serveert public/ en ververst de zones dagelijks.
// Mislukt het verversen, dan blijft de laatste goede versie staan (of die uit het image).
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, relative } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, gzipSync } from "node:zlib";

const WORTEL = join(import.meta.dirname, ".."),
  PUBLIC = join(WORTEL, "public"),
  DATA = process.env.DATA_DIR;
// Deze bestanden ververst de server elke dag. De rest verandert alleen met een nieuw image.
const DAGELIJKS = ["zones.json", "natuur.json"];
const DAG = 86_400_000,
  UUR = 3_600_000;
const TYPE = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
const HEADERS = {
  "Cache-Control": "no-cache",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(self), camera=(), microphone=()",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: https://service.pdok.nl; connect-src 'self' https://api.open-meteo.com https://services.swpc.noaa.gov; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

// Alles staat vooraf in het geheugen: een verzoek kan dus nooit een ander bestand opvragen.
const bestanden = new Map();
const brotli = promisify(brotliCompress);
function laad(pad, inhoud) {
  const type = TYPE[extname(pad)];
  if (!type) return;
  const b = {
    type,
    inhoud,
    etag: `"${createHash("sha256").update(inhoud).digest("base64url").slice(0, 22)}"`,
    gz: type === "image/png" ? null : gzipSync(inhoud),
  };
  bestanden.set(pad, b);
  // Brotli is een kwart kleiner maar kost een paar seconden; tot die tijd krijgt de browser gzip.
  if (b.gz)
    brotli(inhoud).then(
      (br) => (b.br = br),
      (e) => console.error(e.message),
    );
  if (pad === "/index.html") bestanden.set("/", b);
}
for (const f of await readdir(PUBLIC, { recursive: true, withFileTypes: true }))
  if (f.isFile()) {
    const p = join(f.parentPath, f.name);
    laad("/" + relative(PUBLIC, p), await readFile(p));
  }

// Voor sw.js: welke bestanden de app nodig heeft, en een kenmerk dat verandert zodra een ervan verandert.
const paden = [...bestanden.keys()].filter((pad) => !/^\/(sw\.js|index\.html|icons\/.*)$/.test(pad)).sort();
const vast = paden.filter((pad) => !DAGELIJKS.some((naam) => pad === "/data/" + naam));
const kenmerk = createHash("sha256").update(vast.map((pad) => pad + bestanden.get(pad).etag).join());
laad(
  "/versie.js",
  Buffer.from(
    `self.VERSIE = "${kenmerk.digest("hex").slice(0, 12)}";\n` +
      `self.BESTANDEN = ${JSON.stringify(paden.map((pad) => "." + pad))};\n`,
  ),
);

function ververs() {
  // Na tien minuten stopt een vastgelopen poging; "close" plant dan gewoon de volgende.
  const kind = spawn(process.execPath, [join(WORTEL, "scripts/zones.js")], {
    timeout: 600_000,
    stdio: "inherit",
    env: { PATH: process.env.PATH, DATA_DIR: DATA },
  });
  kind.on("error", (e) => console.error("Verversen start niet:", e.message));
  kind.on("close", async (code) => {
    let goed = code === 0;
    if (goed)
      try {
        for (const n of DAGELIJKS) laad("/data/" + n, await readFile(join(DATA, n)));
      } catch (e) {
        goed = false;
        console.error(e.message);
      }
    if (!goed) console.error("Zones verversen mislukt; nieuwe poging over een uur.");
    setTimeout(ververs, goed ? DAG : UUR).unref();
  });
}

const server = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405, { Allow: "GET, HEAD" }).end();
  const pad = req.url.split("?")[0];
  if (pad === "/healthz") return res.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
  const b = bestanden.get(pad);
  if (!b) return res.writeHead(404, { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" }).end("Niet gevonden");
  const h = { ...HEADERS, "Content-Type": b.type, ETag: b.etag, Vary: "Accept-Encoding" };
  if ((req.headers["if-none-match"] ?? "").replaceAll("W/", "").includes(b.etag)) return res.writeHead(304, h).end();
  const mag = req.headers["accept-encoding"] ?? "";
  let inhoud = b.inhoud;
  if (b.br && /\bbr\b/.test(mag)) {
    inhoud = b.br;
    h["Content-Encoding"] = "br";
  } else if (b.gz && /\bgzip\b/.test(mag)) {
    inhoud = b.gz;
    h["Content-Encoding"] = "gzip";
  }
  res.writeHead(200, { ...h, "Content-Length": inhoud.length }).end(req.method === "HEAD" ? undefined : inhoud);
});
server.listen(Number(process.env.PORT) || 8080, () => console.log("Dronekaart draait"));
if (DATA) ververs();
for (const s of ["SIGTERM", "SIGINT"])
  process.on(s, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
