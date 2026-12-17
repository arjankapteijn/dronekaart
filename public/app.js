// Start de app en houdt de stand bij: de gekozen plek, het weer en het gekozen uur.
// Rekenen gebeurt in plek.js en regels.js, tekenen in kaart.js en oordeel.js.
import { lees } from "./infrastructuur.js";
import { keuze, startInstellingen } from "./instellingen.js";
import { maakKaart } from "./kaart.js";
import { startLocatie } from "./locatie.js";
import { json } from "./ophalen.js";
import { tekenOordeel, tekenUitleg } from "./oordeel.js";
import { beoordeelPlek, zonesOud } from "./plek.js";
import { daglicht, weer } from "./regels.js";
import { $, datum, el, meld, vast } from "./scherm.js";
import T from "./teksten.js";
import { haalWeer } from "./weer.js";
import { leegZoekveld, startZoekveld } from "./zoekveld.js";

const UUR = 3_600_000;

const [{ zones, meta }, { natura, grens }] = await Promise.all([
  json("data/zones.json"),
  json("data/natuur.json"),
]).catch((fout) => {
  $("oordeel").replaceChildren(el("p", {}, T.bronnen.zonesFout));
  throw fout;
});
// infra (wegen, spoor en hoogspanning) is groot en komt later. Tot die tijd geeft de toets 'let op'.
const gegevens = { zones, meta, natura, grens, infra: null };

let plek = null; // { lat, lon, marge }
let uren = null; // de weersverwachting per uur, of null zolang die er niet is
let uur = 0; // het gekozen uur in die lijst
let weerfout = "";
let getoondLicht = "";
let aanvraag = 0;

const ditUur = () => Math.floor(Date.now() / UUR) * 3600;
const lichtNu = () => daglicht(ditUur()).waarde;

// --- Scherm bijwerken ---
function toon() {
  if (!plek) return;
  const gekozen = keuze();
  const moment = uren ? new Date(uren[uur].t * 1000) : new Date();
  const beoordeel = (verwachting) => weer(verwachting, gekozen.drone, gekozen.hoogte);
  const stand = {
    ...beoordeelPlek(gegevens, plek, { ...gekozen, datum: moment }),
    rijen: uren && beoordeel(uren[uur]),
    licht: daglicht(uren ? uren[uur].t : ditUur()),
    plek,
    weerfout,
    uren,
    uur,
    moment,
  };
  getoondLicht = lichtNu();
  tekenOordeel(stand, { opnieuw: ververs });
  tekenUitleg(stand, { beoordeel, kiesUur });
}
const tekenZones = () => kaart.tekenZones(zones, { ...keuze(), datum: new Date() });
function toonVersie() {
  $("versie").textContent = vast(T.bronnen.zones(datum(meta.uitgegeven), datum(meta.opgehaald)));
  $("verouderd").hidden = !zonesOud(meta);
}

// --- Plek, weer en uur kiezen ---
function kiesPlek({ lat, lon, marge = 0 }, zoom) {
  plek = { lat, lon, marge };
  kaart.zetPlek(plek, zoom);
  leegZoekveld();
  $("titel").className = "sr";
  laadLijnen();
  ververs();
  scrollTo(0, 0);
  $("paneel").scrollTop = 0;
}
function kiesUur(i) {
  uur = i;
  toon();
}
async function ververs() {
  const nummer = ++aanvraag;
  uren = null;
  uur = 0;
  weerfout = "";
  toon();
  let nieuw = null;
  try {
    nieuw = await haalWeer(plek);
  } catch (fout) {
    console.error(fout);
  }
  if (nummer !== aanvraag) return; // er loopt intussen een nieuwere aanvraag
  uren = nieuw;
  weerfout = nieuw ? "" : T.weer.fout;
  toon();
}
let lijnenBezig = false;
async function laadLijnen() {
  if (gegevens.infra || lijnenBezig) return;
  lijnenBezig = true;
  try {
    const data = await json("data/infra.json");
    gegevens.infra = lees(data);
    $("wegenversie").textContent = vast(T.bronnen.datum(datum(data.meta.wegen)));
    $("osmversie").textContent = vast(T.bronnen.datum(datum(data.meta.osm)));
  } catch (fout) {
    console.error(fout);
  }
  lijnenBezig = false;
  toon();
  kaart.zetLijnen(gegevens.infra);
}
// Blijft de app open of komt die terug uit de achtergrond, dan mag een oud oordeel niet als 'nu' blijven staan.
function houdActueel() {
  toonVersie();
  if (!plek) return;
  if (uren && uren[0].t < ditUur()) {
    tekenZones();
    ververs();
  } else if (getoondLicht !== lichtNu()) toon();
}

// --- Start ---
const kaart = maakKaart({
  natura,
  bijTik: (lat, lon) => {
    meld("");
    kiesPlek({ lat, lon });
  },
});
let wacht;
startInstellingen(() => {
  toon();
  clearTimeout(wacht);
  wacht = setTimeout(tekenZones, 150); // niet bij elke stap van de schuif
});
startZoekveld(kiesPlek);
startLocatie(kiesPlek, () => !plek);
// Op een groot scherm is er ruimte om alles open te tonen.
if (matchMedia("(min-width:48em) and (min-height:40em)").matches) $("legenda").open = $("instelvak").open = true;
toonVersie();
tekenZones();
laadLijnen();

setInterval(houdActueel, 60_000);
document.addEventListener("visibilitychange", houdActueel);
// Is er weer verbinding, haal dan alsnog op wat eerder mislukte.
addEventListener("online", () => {
  laadLijnen();
  if (weerfout) ververs();
});
if ("serviceWorker" in navigator && isSecureContext) {
  const { serviceWorker } = navigator;
  // Is er een nieuwe versie en ben je nog nergens mee bezig, dan laadt de app die meteen. Anders de volgende keer.
  if (serviceWorker.controller)
    serviceWorker.addEventListener("controllerchange", () => {
      if (!plek && !$("plaats").value) location.reload();
    });
  serviceWorker.register("sw.js").catch(() => {});
}
