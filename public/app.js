import drones from "./drones.js";
import * as I from "./infrastructuur.js";
import { inVlak, totLijn } from "./meetkunde.js";
import * as R from "./regels.js";
import * as Z from "./zoeken.js";

const $ = (id) => document.getElementById(id);
async function json(url, opties) {
  const r = await fetch(url, opties);
  if (!r.ok) throw new Error(`${r.status} bij ${url}`);
  return r.json();
}
// Houdt een getal en zijn eenheid op dezelfde regel, net als een dag en zijn maand.
const vast = (t) => String(t).replace(/(\d) (?=(?:m|km|km\/u|uur|[a-z]{3,9} \d{4})(?![\p{L}]))/gu, "$1\u00a0");
const el = (tag, cls, tekst) => { const n = document.createElement(tag); if (cls) n.className = cls; if (tekst != null) n.textContent = vast(tekst); return n; };
const tijd = (d, o) => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", ...o }).format(d);
const datum = (d) => tijd(new Date(d), { dateStyle: "medium" });
const link = (t, u) => { const l = el("a", "", t); l.href = u; l.target = "_blank"; l.rel = "noopener"; return l; };
const [{ zones, meta }, { natura, grens }] = await Promise.all([json("data/zones.json"), json("data/natuur.json")]).catch((e) => {
  $("oordeel").replaceChildren(el("p", "", "De app kan de zones niet ophalen. Open de app opnieuw of gebruik GoDrone."));
  throw e;
});

const WOORD = ["Geen beperking", "Let op", "Niet vliegen"];
// Pictogram met eigen vorm per niveau (rond, driehoek, achthoek) en een woord voor schermlezers.
const icoon = (n, woord = WOORD[n]) => {
  const f = document.createDocumentFragment(), s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use");
  s.setAttribute("class", `i n${n}`); s.setAttribute("aria-hidden", "true"); u.setAttribute("href", `#i${n}`); s.append(u); f.append(s);
  if (woord) f.append(el("span", "sr", `${woord}: `));
  return f;
};
// Noemt de oorzaken van het zwaarste niveau, elk één keer en hooguit twee bij naam. Een code tussen haakjes staat onder 'Op deze plek'.
const oorzaken = (namen) => (namen = [...new Set(namen.map((n) => n.replace(/ \([^)]*\)$/, "")))]).slice(0, 2).map((n, i) => (i && !/^(Natura|E[HD])/.test(n) ? n[0].toLowerCase() + n.slice(1) : n)).join(", ") + (namen.length > 2 ? ` en nog ${namen.length - 2}` : "");
const weernaam = (r) => r.naam.replace("stoten op 10 m", "stoten") + (r.waarde === "onbekend" ? " onbekend" : "");
let punt = null, uren = null, weerfout = "", uur = 0, aanvraag = 0, lichtstand = "";

// --- Instellingen ---
for (const d of drones) $("drone").add(new Option(d.naam, d.id));
$("drone").add(new Option("Andere drone (zelf invullen)", "eigen"));
try { const b = JSON.parse(localStorage.getItem("dronekaart") ?? "{}"); if ([...$("drone").options].some((o) => o.value === b.drone)) $("drone").value = b.drone; else $("drone").value = "mini-4-pro"; if (b.hoogte >= 10 && b.hoogte <= 120) $("hoogte").value = b.hoogte; $("a2").checked = !!b.a2; } catch { $("drone").value = "mini-4-pro"; }

function keuze() {
  const getal = (id, std) => (Number.isFinite($(id).valueAsNumber) ? $(id).valueAsNumber : std);
  const d = drones.find((x) => x.id === $("drone").value) ?? { id: "eigen", wind: getal("e-wind", 5), tmin: getal("e-tmin", 0), tmax: getal("e-tmax", 40) };
  const sub = d.id === "eigen" ? $("e-sub").value : d.klasse === "C2" ? ($("a2").checked ? "A2" : "A3") : "A1";
  return { drone: d, sub, hoogte: +$("hoogte").value };
}
const SUBTEKST = { A1: "vlieg niet boven mensenmenigten", A2: "vlieg niet boven mensen en houd afstand", A3: "blijf ver van mensen en bebouwing" };
function toonInstellingen() {
  const { drone: d, sub, hoogte } = keuze();
  $("eigen").hidden = d.id !== "eigen"; $("a2rij").hidden = d.klasse !== "C2";
  $("hoogteuit").textContent = `${hoogte} m`;
  $("dronefeit").textContent = (d.klasse ? `${d.klasse === "geen" ? "Zonder Cx-label" : `${d.klasse}-label`}, ${d.gewicht.replace("<", "onder")}, wind tot ${Math.round(d.wind * 3.6)} km/u. ` : "") + `Subcategorie ${sub}: ${SUBTEKST[sub]}.`;
  try { localStorage.setItem("dronekaart", JSON.stringify({ drone: $("drone").value, hoogte, a2: $("a2").checked })); } catch {}

  $("samenvatting").textContent = `${$("drone").selectedOptions[0].text.replace(/ \(.*/, "")}, ${hoogte} m hoog`;
  $("subregel").textContent = `${sub}: ${SUBTEKST[sub]}`;
}

// --- Kaart ---
const kaart = L.map("kaart", { preferCanvas: true, zoomControl: false, minZoom: 7, maxZoom: 17 }).setView([52.15, 5.3], 8);
L.control.zoom({ position: "bottomright", zoomInTitle: "Inzoomen", zoomOutTitle: "Uitzoomen" }).addTo(kaart);
L.tileLayer("https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/{z}/{x}/{y}.png", { maxZoom: 19, attribution: 'Kaart &copy; <a href="https://www.kadaster.nl">Kadaster</a>' }).addTo(kaart);
kaart.attributionControl.setPrefix(false);
// Alle zones delen één laag en zijn zelf dekkend: waar ze overlappen wint het zwaarste niveau. Pas de laag is doorzichtig (zie style.css).
kaart.createPane("natuur"); kaart.createPane("zones");
const VLAK = { interactive: false, stroke: false, fillOpacity: 1 };
const ll = (r) => r.map(([x, y]) => [y, x]);
const natuurlaag = L.layerGroup(natura.map((n) => L.polygon(n.vlakken.map((v) => v.map(ll)), { ...VLAK, pane: "natuur", color: "#2f8f4e" }))).addTo(kaart);
const zonelaag = L.layerGroup().addTo(kaart);
$("natuuraan").onchange = (e) => (e.target.checked ? (natuurlaag.addTo(kaart), tekenZones()) : natuurlaag.remove());
function tekenZones() {
  const k = { ...keuze(), datum: new Date() };
  zonelaag.clearLayers();
  const lijst = zones.map((z) => [z, R.zone(z, k)]).filter(([, o]) => o && o.niveau).sort((a, b) => a[1].niveau - b[1].niveau);
  for (const [z, o] of lijst) {
    const s = { ...VLAK, pane: "zones", color: o.niveau === 2 ? "#b8000b" : "#f59b00" };
    zonelaag.addLayer(z.cirkel ? L.circle([z.cirkel[1], z.cirkel[0]], { ...s, radius: z.cirkel[2] }) : L.polygon(z.vlak.map(ll), s));
  }
}
// Wegen, spoor en hoogspanning: groot bestand, dus los laden. Tot het er is, geeft de toets 'let op'.
let infra = null, infraBezig = false;
const infralaag = L.layerGroup([], { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, Rijkswaterstaat' }).addTo(kaart);
async function laadInfra() {
  if (infra || infraBezig) return;
  infraBezig = true;
  try {
    const data = await json("data/infra.json");
    infra = I.lees(data);
    $("wegenversie").textContent = vast(`, ${datum(data.meta.wegen)}`); $("osmversie").textContent = vast(`, ${datum(data.meta.osm)}`);
  } catch (e) { console.error(e); }
  infraBezig = false; toon(); tekenInfra();
}
// Per soort: schakelaar in de legenda, kleur en (onder de grond) streepjes.
const INFRASTIJL = { weg: ["wegaan", "#6a3fb0"], spoor: ["spooraan", "#222"], spoortunnel: ["spooraan", "#222", "5 6"], tram: ["spooraan", "#777"], hoogspanning: ["stroomaan", "#0a6fb5"], kabel: ["stroomaan", "#0a6fb5", "5 6"], station: ["stroomaan", "#0a6fb5"] };
function tekenInfra() {
  infralaag.clearLayers();
  $("zoomtip").hidden = kaart.getZoom() >= 12;
  if (!infra || kaart.getZoom() < 12) return;
  const b = kaart.getBounds().pad(0.2);
  for (const [soort, [schakelaar, color, dashArray]] of Object.entries(INFRASTIJL)) {
    if (!$(schakelaar).checked) continue;
    const lijnen = I.inBeeld(infra, soort, b.getWest(), b.getSouth(), b.getEast(), b.getNorth()).map(ll);
    if (lijnen.length) infralaag.addLayer(L.polyline(lijnen, { interactive: false, color, dashArray, weight: kaart.getZoom() < 14 ? 1.5 : 2.5, opacity: 0.8 }));
  }
}
kaart.on("moveend", tekenInfra);
for (const id of ["wegaan", "spooraan", "stroomaan"]) $(id).onchange = tekenInfra;
let pin, cirkel;
function kies(lat, lon, zoom, marge = 0) {
  punt = { lat, lon, marge };
  cirkel?.remove(); cirkel = marge > 15 ? L.circle([lat, lon], { radius: marge, interactive: false, color: "#17211f", weight: 1, dashArray: "4 4", fillOpacity: 0.06 }).addTo(kaart) : null;
  pin ??= L.marker([lat, lon], { icon: L.divIcon({ className: "pin", iconSize: [22, 22] }), interactive: false, keyboard: false }).addTo(kaart);
  pin.setLatLng([lat, lon]);
  if (zoom) kaart.setView([lat, lon], zoom);
  $("plaats").value = ""; $("treffers").replaceChildren(); $("titel").className = "sr";
  uren = null; weerfout = ""; uur = 0; laadInfra(); toon(); haalWeer();
  scrollTo(0, 0); $("paneel").scrollTop = 0;
}
kaart.on("click", (e) => { meld(""); kies(e.latlng.lat, e.latlng.lng); });

// --- Weer ---
async function haalWeer() {
  const nr = ++aanvraag;
  const q = new URLSearchParams({ latitude: punt.lat.toFixed(2), longitude: punt.lon.toFixed(2), models: "knmi_seamless", timeformat: "unixtime", timezone: "GMT", forecast_hours: 36,
    hourly: "temperature_2m,precipitation,precipitation_probability,visibility,wind_speed_10m,wind_speed_80m,wind_speed_100m,wind_speed_120m,wind_gusts_10m" });
  const opties = { referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15000) };
  const [w, kp] = await Promise.allSettled([json("https://api.open-meteo.com/v1/forecast?" + q, opties), json("https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json", opties)]);
  if (nr !== aanvraag) return;
  if (w.status === "rejected" || !w.value.hourly?.time?.length) { weerfout = "De app kan het weer niet ophalen. Controleer je verbinding."; return toon(); }
  const h = w.value.hourly, kps = kp.status === "fulfilled" ? kp.value.map((k) => [Date.parse(k.time_tag + "Z") / 1000, +k.kp]) : [];
  const g = (k, i) => h[k]?.[i] ?? NaN;
  uren = h.time.map((t, i) => {
    // Het zicht in het model springt per uur; neem daarom het laagste van dit uur en de buururen.
    const z = [i - 1, i, i + 1].map((j) => h.visibility?.[j]).filter(Number.isFinite);
    return { t, temp: g("temperature_2m", i), regen: g("precipitation", i), kans: g("precipitation_probability", i), zicht: z.length ? Math.min(...z) : NaN,
      w10: g("wind_speed_10m", i), w80: g("wind_speed_80m", i), w100: g("wind_speed_100m", i), w120: g("wind_speed_120m", i), stoot: g("wind_gusts_10m", i),
      kp: kps.find(([s]) => t >= s && t < s + 10800)?.[1] ?? NaN };
  });
  toon();
}

// --- Oordeel ---
const ditUur = () => Math.floor(Date.now() / 36e5) * 3600;
const lichtNu = () => R.daglicht(ditUur()).waarde;
// Oude zones kunnen een nieuw verbod missen.
const zonesOud = () => (Date.now() - Date.parse(meta.opgehaald)) / 864e5 > 3 || Date.now() > Date.parse(meta.geldigTot);
// Blijft de app open of komt die terug uit de achtergrond, dan mag een oud oordeel niet als 'nu' blijven staan.
function houdActueel() {
  toonVersie();
  if (!punt) return;
  if (uren && uren[0].t < ditUur()) { uren = null; weerfout = ""; uur = 0; tekenZones(); toon(); haalWeer(); } else if (lichtstand !== lichtNu()) toon();
}
setInterval(houdActueel, 60_000);
document.addEventListener("visibilitychange", houdActueel);
function toon() {
  if (!punt) return;
  const k = keuze(), vak = $("oordeel"), rest = $("details"), { lat, lon, marge } = punt;
  const schuif = $("uren")?.scrollLeft ?? 0;
  vak.replaceChildren(); rest.replaceChildren();
  lichtstand = lichtNu();
  // Ligt dit vlak op deze plek, of zo dichtbij dat het door de gps of de vereenvoudigde rand (20 m) net anders kan zijn?
  const speling = Math.max(marge, 20), bij = (v) => v.some((r) => totLijn(lon, lat, r) <= speling);
  const inNL = grens.some((v) => inVlak(lon, lat, v));
  const moment = uren ? new Date(uren[uur].t * 1000) : new Date();
  const items = zones.filter((z) => R.raakt(z, lon, lat)).map((z) => ({ naam: R.naam(z), id: z.id, ...R.zone(z, { ...k, datum: moment }) })).filter((z) => z.uitleg);
  // De gps zit er soms naast: noem ook zones die binnen de foutmarge liggen.
  if (marge) for (const z of zones) {
    const o = R.zone(z, { ...k, datum: moment });
    if (o?.niveau && !R.raakt(z, lon, lat) && R.afstandTot(z, lon, lat) <= marge) items.push({ naam: R.naam(z), id: z.id, niveau: 1, uitleg: `Mogelijk ben je in deze zone. Je locatie is nauwkeurig tot ongeveer ${Math.round(marge)} m. ${o.uitleg}` });
  }
  if (!inNL) items.unshift({ naam: "Buiten de Nederlandse landsgrens", niveau: 2, uitleg: "De app kent alleen Nederland. Gebruik de dronekaart van dat land." });
  else if (grens.some(bij)) items.push({ naam: "Vlak bij de landsgrens", niveau: 1, uitleg: "Over de grens gelden andere regels. Gebruik daar de dronekaart van dat land." });
  for (const n of natura) if (n.vlakken.some((v) => inVlak(lon, lat, v) || bij(v))) items.push({ naam: `Natura 2000: ${n.naam}`, niveau: 1, uitleg: "Soms is vliegen hier verboden. Vraag dit aan de provincie of gebiedsbeheerder." });
  if (k.sub === "A3") items.push({ naam: "Afstand tot bebouwing", niveau: 1, uitleg: "Blijf in A3 minstens 150 m van woon-, winkel-, industrie- en recreatiegebieden. Deze gebieden staan niet op de kaart. Controleer dit zelf." });
  if (zonesOud()) items.push({ naam: "Zones mogelijk verouderd", niveau: 1, uitleg: "Een nieuw verbod ontbreekt misschien. Controleer deze plek in GoDrone." });
  const lijnen = I.toets(infra, lon, lat, k.sub, marge);
  items.push(...lijnen.items);
  items.sort((a, b) => b.niveau - a.niveau);
  const rijen = uren ? R.weer(uren[uur], k.drone, k.hoogte) : null;
  const licht = R.daglicht(uren ? uren[uur].t : ditUur());
  const nz = R.ergste(items), nw = rijen ? R.ergste(rijen.filter((r) => r.naam !== "Daglicht")) : 1, n = Math.max(nz, nw, licht.niveau);
  vak.dataset.niveau = n; // vast punt voor de browsertests, los van tekst en opmaak

  const kop = el("div", `kop n${n}`), titel = el("strong"), dl = el("dl");
  titel.append(icoon(n, ""), ["Geen beperking gevonden", "Let op", "Niet vliegen"][n]);
  const regel = (wat, niveau, tekst) => { const dd = el("dd"); dd.append(icoon(niveau), el("span", "", tekst)); dl.append(el("dt", "", wat), dd); };
  regel("Plek", nz, nz ? oorzaken(items.filter((z) => z.niveau === nz).map((z) => z.naam)) : "Geen beperking");
  regel("Weer", nw, !rijen ? (weerfout ? "Niet gecontroleerd" : "Ophalen...") : nw ? oorzaken(rijen.filter((r) => r.niveau === nw && r.naam !== "Daglicht").map(weernaam)) : "Binnen de limieten van je drone");
  // Binnen de daglichtperiode volstaan de tijden; anders staat hier wat je moet weten. Onder het weer staat dan ook het verbod.
  regel("Licht", licht.niveau, licht.niveau === 2 ? licht.uitleg : licht.niveau ? licht.waarde[0].toUpperCase() + licht.waarde.slice(1) : licht.grens);
  if (uur) dl.append(el("dt", "", "Tijd"), el("dd", "", tijd(moment, { weekday: "long", hour: "2-digit", minute: "2-digit" })));
  kop.append(titel, dl);
  if (weerfout) { const b = el("button", "", "Weer opnieuw ophalen"); b.type = "button"; b.onclick = () => { weerfout = ""; toon(); haalWeer(); }; kop.append(b); }
  kop.append(link("Controleer ook in GoDrone", "https://map.godrone.nl/")); vak.append(kop);

  rest.append(el("h2", "", "Op deze plek"));
  if (!items.length) rest.append(el("p", "stil", "Hier is geen zone of Natura 2000-gebied. De afstand tot wegen, spoor en hoogspanning is groot genoeg."));
  const ul = el("ul", "zones");
  for (const z of items) { const li = el("li"), d = el("div"); d.append(el("b", "", z.naam[0].toUpperCase() + z.naam.slice(1)), el("span", "", z.uitleg)); if (z.id) d.append(el("small", "", ` Zone ${z.id}`)); li.append(icoon(z.niveau, z.niveau ? WOORD[z.niveau] : "Nu niet actief"), d); ul.append(li); }
  rest.append(ul);
  if (lijnen.dichtbij) rest.append(el("p", "stil", `In de buurt: ${lijnen.dichtbij}.`));

  const weerkop = el("h2", "", "Weer"); if (uren) weerkop.append(el("small", "", tijd(moment, { weekday: "long", hour: "2-digit", minute: "2-digit" }))); rest.append(weerkop);
  if (weerfout) rest.append(el("p", "", weerfout));
  else if (!rijen) rest.append(el("p", "stil", "Weer ophalen..."));
  else {
    const strook = el("div"); strook.id = "uren"; strook.setAttribute("role", "group"); strook.setAttribute("aria-label", "Weer per uur");
    uren.forEach((u, i) => {
      const t = new Date(u.t * 1000), uurtekst = tijd(t, { hour: "2-digit" }).replace(/\D/g, ""), oordelen = R.weer(u, k.drone, k.hoogte), nu = R.ergste(oordelen), b = el("button", `n${nu}`);
      // Uren waarin het te donker is om te vliegen krijgen een rustige achtergrond; het kruis blijft.
      if (oordelen.some((r) => r.naam === "Daglicht" && r.niveau === 2)) b.classList.add("nacht");
      if (i && uurtekst === "00") strook.append(el("span", "dag", tijd(t, { weekday: "short" })));
      b.type = "button"; b.append(icoon(nu), el("span", "", i ? `${uurtekst}u` : "Nu")); b.setAttribute("aria-pressed", i === uur);
      b.onclick = () => { uur = i; toon(); $("uren").querySelectorAll("button")[i].focus({ preventScroll: true }); }; strook.append(b);
    });
    const tabel = el("table"), tb = el("tbody");
    for (const r of rijen) { const tr = el("tr", r.niveau ? "op" : ""), th = el("th", "", r.naam), s = el("td"); th.scope = "row"; if (r.grens) th.append(el("small", "", r.grens)); s.append(icoon(r.niveau, ["Goed", "Let op", "Niet vliegen"][r.niveau])); tr.append(th, el("td", "", r.waarde), s); tb.append(tr); }
    tabel.append(tb); rest.append(strook, tabel, el("p", "stil", "Hoger zijn windstoten vaak sterker. 'Let op' begint bij 70% van de windlimiet."));
    // CC BY 4.0: naam en licentie horen zichtbaar bij de weergegevens.
    const bron = el("p", "stil"); bron.append("Bron: ", link("Open-Meteo", "https://open-meteo.com/"), " (", link("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/deed.nl"), ")."); rest.append(bron);
    strook.scrollLeft = schuif;
  }
  if (licht.niveau) rest.append(el("p", "stil", "In het donker vliegen is verboden, ook met een knipperlicht."));
  rest.append(el("h2", "", "Controleer zelf"));
  const c = el("ul", "check");
  for (const t of ["Tijdelijke vliegverboden (NOTAM's) en evenementen", "Lokale regels, mensen en obstakels", "Wegen en kabels die niet op de kaart staan"]) c.append(el("li", "", t));
  rest.append(c);
}

// --- Zoeken op plaats, wijk of buurt, in de browser zelf ---
let plaatsen;
const laadPlaatsen = () => (plaatsen ??= json("data/plaatsen.json").then(Z.lees).catch((e) => { plaatsen = undefined; throw e; }));
async function toonTreffers() {
  const q = $("plaats").value, lijst = $("treffers"); meld("");
  if (q.trim().length < 2) return lijst.replaceChildren();
  let alle;
  try { alle = await laadPlaatsen(); } catch { return lijst.replaceChildren(el("li", "", "De app kan de plaatsen niet ophalen. Tik op de kaart.")); }
  if (q !== $("plaats").value) return;
  const gevonden = Z.zoek(alle, q);
  lijst.replaceChildren(...gevonden.map((p) => {
    const li = el("li"), b = el("button", "", p.naam); b.type = "button"; b.append(el("small", "", p.bij));
    b.onclick = () => { $("plaats").blur(); kies(p.lat, p.lon, p.wijk ? 14 : 13); $("plaats").value = p.naam; meld(`Dit is het midden van ${p.naam}. Tik op de kaart voor je eigen plek.`); };
    li.append(b); return li;
  }));
  if (!gevonden.length) lijst.append(el("li", "", "Niets gevonden. Zoek op een plaats, wijk of buurt."));
}
$("zoek").onsubmit = (e) => { e.preventDefault(); toonTreffers(); };
$("plaats").oninput = toonTreffers;
$("plaats").onfocus = () => laadPlaatsen().catch(() => {});
// --- Locatie via de browser ---
let meldklok;
function meld(t, kort) { clearTimeout(meldklok); $("melding").textContent = vast(t); $("melding").hidden = !t; if (kort) meldklok = setTimeout(() => meld(""), 6000); }
function bepaalLocatie() {
  if (!isSecureContext) return meld("Je locatie werkt alleen via https. Tik op de kaart.");
  if (!navigator.geolocation) return meld("Je browser kan je locatie niet bepalen. Tik op de kaart.");
  $("hier").disabled = true; $("treffers").replaceChildren(); meld("Locatie bepalen...");
  const klaar = () => { $("hier").disabled = false; };
  navigator.geolocation.getCurrentPosition(
    ({ coords: c }) => { klaar(); const m = Math.round(c.accuracy);
      // Een onnauwkeurige locatie blijft gemeld tot je zelf een plek kiest.
      if (m > 100) meld(`Je locatie is onnauwkeurig: tot ongeveer ${m} m. Tik op de kaart voor je eigen plek.`); else meld(`Je locatie is nauwkeurig tot ongeveer ${m} m.`, true);
      kies(c.latitude, c.longitude, c.accuracy > 2000 ? 11 : 14, c.accuracy); },
    (f) => { klaar(); meld(f.code === 1 ? "De app heeft geen toestemming voor je locatie. Sta dit toe in je browser of tik op de kaart." : "De app kan je locatie niet bepalen. Ga naar buiten of tik op de kaart."); },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
}
$("hier").onclick = bepaalLocatie;
// Alleen automatisch als je eerder al toestemming gaf; anders vraagt de app het pas na een tik op de knop.
navigator.permissions?.query({ name: "geolocation" }).then((p) => { if (p.state === "granted" && !punt) bepaalLocatie(); }).catch(() => {});

if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});

let wacht;
$("instellingen").onsubmit = (e) => e.preventDefault();
$("instellingen").oninput = () => { toonInstellingen(); toon(); clearTimeout(wacht); wacht = setTimeout(tekenZones, 150); };

function toonVersie() {
  $("versie").textContent = vast(`, ${datum(meta.uitgegeven)} (opgehaald op ${datum(meta.opgehaald)})`);
  $("verouderd").hidden = !zonesOud();
}
// Op een groot scherm is er ruimte om alles open te tonen.
if (matchMedia("(min-width:48em) and (min-height:40em)").matches) $("legenda").open = $("instelvak").open = true;
toonVersie(); toonInstellingen(); tekenZones(); laadInfra();
