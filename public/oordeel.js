// Tekent het oordeel en de uitleg eronder. Rekent zelf niets uit: alles komt binnen als gegevens.
import { ergste } from "./regels.js";
import { $, dagtijd, el, icoon, link, tijd } from "./scherm.js";
import T from "./teksten.js";

const hoofdletter = (tekst) => tekst[0].toUpperCase() + tekst.slice(1);
// GoDrone opent op dezelfde plek, zoals de link die GoDrone zelf maakt.
const godrone = ({ lat, lon }) => `https://map.godrone.nl/#loc=${lat.toFixed(5)},${lon.toFixed(5)},15`;

// Noemt de oorzaken van het zwaarste niveau, elk één keer en hooguit twee bij naam.
// Een code tussen haakjes staat onder 'Op deze plek'.
function oorzaken(namen) {
  const uniek = [...new Set(namen.map((naam) => naam.replace(/ \([^)]*\)$/, "")))];
  const klein = (naam) => (/^(Natura|E[HD])/.test(naam) ? naam : naam[0].toLowerCase() + naam.slice(1));
  const genoemd = uniek.slice(0, 2).map((naam, i) => (i ? klein(naam) : naam));
  return genoemd.join(", ") + (uniek.length > 2 ? T.oordeel.enNog(uniek.length - 2) : "");
}
const zwaarste = (lijst, niveau) => lijst.filter((item) => item.niveau === niveau);
const weernaam = ({ naam, kort = naam, waarde }) => (waarde === T.onbekend ? `${kort} ${T.onbekend}` : kort);

// Elke regel in het oordeel: [wat, niveau, tekst].
function plekregel({ items }) {
  const niveau = ergste(items);
  const namen = zwaarste(items, niveau).map((item) => item.naam);
  return [T.oordeel.plek, niveau, niveau ? oorzaken(namen) : T.oordeel.plekGoed];
}
function weerregel({ rijen, weerfout }) {
  if (!rijen) return [T.weer.kop, 1, weerfout ? T.oordeel.weerOnbekend : T.laden];
  const weer = rijen.filter((rij) => !rij.licht);
  const niveau = ergste(weer);
  return [T.weer.kop, niveau, niveau ? oorzaken(zwaarste(weer, niveau).map(weernaam)) : T.oordeel.weerGoed];
}
// Binnen de daglichtperiode volstaan de tijden; anders staat hier wat je moet weten.
function lichtregel({ licht }) {
  const tekst = [licht.grens, hoofdletter(licht.waarde), licht.uitleg][licht.niveau];
  return [T.oordeel.licht, licht.niveau, tekst];
}

// stand: { items, dichtbij, rijen, licht, plek, weerfout, uren, uur, moment }.
export function tekenOordeel(stand, { opnieuw }) {
  const regels = [plekregel(stand), weerregel(stand), lichtregel(stand)];
  const niveau = Math.max(...regels.map((regel) => regel[1]));
  const lijst = el("dl");
  for (const [wat, n, tekst] of regels) lijst.append(el("dt", {}, wat), el("dd", {}, icoon(n), el("span", {}, tekst)));
  if (stand.uur) lijst.append(el("dt", {}, T.oordeel.tijd), el("dd", {}, dagtijd(stand.moment)));

  $("oordeel").dataset.niveau = niveau; // vast punt voor de browsertests, los van tekst en opmaak
  $("oordeel").replaceChildren(
    el(
      "div",
      { className: `kop n${niveau}` },
      el("strong", {}, icoon(niveau, ""), niveau ? T.niveau[niveau] : T.oordeel.goed),
      lijst,
      stand.weerfout && el("button", { type: "button", onclick: opnieuw }, T.oordeel.weerOpnieuw),
      link(T.oordeel.godrone, godrone(stand.plek)),
    ),
  );
}

const stil = (...inhoud) => el("p", { className: "stil" }, ...inhoud);

function plekdeel({ items, dichtbij }) {
  const rij = ({ niveau, naam, uitleg, id }) =>
    el(
      "li",
      {},
      icoon(niveau, niveau ? T.niveau[niveau] : T.plek.nietActief),
      el("div", {}, el("b", {}, hoofdletter(naam)), el("span", {}, uitleg), id && el("small", {}, T.plek.zone(id))),
    );
  return [
    el("h2", {}, T.plek.kop),
    !items.length && stil(T.plek.niets),
    el("ul", { className: "zones" }, ...items.map(rij)),
    dichtbij && stil(T.plek.dichtbij(dichtbij)),
  ];
}

function urenstrook({ uren, uur }, { kiesUur, beoordeel }) {
  const strook = el("div", { id: "uren", role: "group", ariaLabel: T.weer.perUur });
  uren.forEach((verwachting, i) => {
    const begin = new Date(verwachting.t * 1000);
    const uurtekst = tijd(begin, { hour: "2-digit" }).replace(/\D/g, "");
    const rijen = beoordeel(verwachting);
    const niveau = ergste(rijen);
    // Uren waarin het te donker is om te vliegen krijgen een rustige achtergrond; het kruis blijft.
    const nacht = rijen.some((rij) => rij.licht && rij.niveau === 2);
    if (i && uurtekst === "00") strook.append(el("span", { className: "dag" }, tijd(begin, { weekday: "short" })));
    strook.append(
      el(
        "button",
        {
          type: "button",
          className: `n${niveau}${nacht ? " nacht" : ""}`,
          ariaPressed: i === uur,
          onclick: () => {
            kiesUur(i);
            $("uren").querySelectorAll("button")[i].focus({ preventScroll: true });
          },
        },
        icoon(niveau),
        el("span", {}, i ? T.weer.uur(uurtekst) : T.weer.nu),
      ),
    );
  });
  return strook;
}

function weertabel({ rijen }) {
  const rij = ({ niveau, naam, grens, waarde }) =>
    el(
      "tr",
      { className: niveau ? "op" : "" },
      el("th", { scope: "row" }, naam, grens && el("small", {}, grens)),
      el("td", {}, waarde),
      el("td", {}, icoon(niveau)),
    );
  return el("table", {}, el("tbody", {}, ...rijen.map(rij)));
}

function weerdeel(stand, acties) {
  const { rijen, weerfout, moment } = stand;
  const kop = el("h2", {}, T.weer.kop, rijen && el("small", {}, dagtijd(moment)));
  if (weerfout) return [kop, el("p", {}, weerfout)];
  if (!rijen) return [kop, stil(T.laden)];
  return [
    kop,
    urenstrook(stand, acties),
    weertabel(stand),
    stil(T.weer.uitleg),
    // CC BY 4.0: naam en licentie horen zichtbaar bij de weergegevens.
    stil(
      T.weer.bron,
      link("Open-Meteo", "https://open-meteo.com/"),
      " (",
      link("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/deed.nl"),
      ").",
    ),
  ];
}

const zelfdeel = () => [
  el("h2", {}, T.controleer.kop),
  el("ul", { className: "check" }, ...T.controleer.lijst.map((tekst) => el("li", {}, tekst))),
];

// acties: kiesUur(i) kiest een uur, beoordeel(uur) geeft de weerrijen van dat uur.
export function tekenUitleg(stand, acties) {
  const schuif = $("uren")?.scrollLeft ?? 0;
  const delen = [
    ...plekdeel(stand),
    ...weerdeel(stand, acties),
    stand.licht.niveau && stil(T.licht.verbod),
    ...zelfdeel(),
  ];
  $("details").replaceChildren(...delen.filter(Boolean));
  if ($("uren")) $("uren").scrollLeft = schuif;
}
