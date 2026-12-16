// Hulpjes om iets op het scherm te zetten. Alle tekst gaat als tekst de pagina in, nooit als HTML.
import T from "./teksten.js";

export const $ = (id) => document.getElementById(id);

// Houdt een getal en zijn eenheid op dezelfde regel, net als een dag en zijn maand.
export const vast = (tekst) =>
  String(tekst).replace(/(\d) (?=(?:m|km|km\/u|uur|[a-z]{3,9} \d{4})(?![\p{L}]))/gu, "$1 ");

// Maakt een element, bijvoorbeeld el("p", { className: "stil" }, "tekst", ander element). Lege inhoud telt niet mee.
export function el(tag, eigenschappen = {}, ...inhoud) {
  const element = Object.assign(document.createElement(tag), eigenschappen);
  element.append(...inhoud.filter(Boolean).map((deel) => (typeof deel === "string" ? vast(deel) : deel)));
  return element;
}
export const link = (tekst, href) => el("a", { href, target: "_blank", rel: "noopener" }, tekst);

// Pictogram met een eigen vorm per niveau (rond, driehoek, achthoek) en een woord voor schermlezers.
export function icoon(niveau, woord = T.niveau[niveau]) {
  const SVG = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(SVG, "svg");
  const vorm = document.createElementNS(SVG, "use");
  svg.setAttribute("class", `i n${niveau}`);
  svg.setAttribute("aria-hidden", "true");
  vorm.setAttribute("href", `#i${niveau}`);
  svg.append(vorm);
  const uit = document.createDocumentFragment();
  uit.append(svg);
  if (woord) uit.append(el("span", { className: "sr" }, `${woord}: `));
  return uit;
}

// Alle tijden zijn Nederlandse tijd, ook als het apparaat anders staat.
export const tijd = (datum, opties) =>
  new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", ...opties }).format(datum);
export const dagtijd = (datum) => tijd(datum, { weekday: "long", hour: "2-digit", minute: "2-digit" });
export const datum = (moment) => tijd(new Date(moment), { dateStyle: "medium" });

// Melding op de kaart. Een korte melding verdwijnt vanzelf.
let meldklok;
export function meld(tekst, { kort = false } = {}) {
  clearTimeout(meldklok);
  $("melding").textContent = vast(tekst);
  $("melding").hidden = !tekst;
  if (kort) meldklok = setTimeout(() => meld(""), 6000);
}
