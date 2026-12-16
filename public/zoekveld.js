// Het zoekveld: zoekt op plaats, wijk of buurt. De zoektekst blijft in de browser.
import { json } from "./ophalen.js";
import { $, el, meld } from "./scherm.js";
import T from "./teksten.js";
import { lees, zoek } from "./zoeken.js";

// Pas ophalen als iemand wil zoeken, en opnieuw proberen als dat mislukt.
let plaatsen;
function laadPlaatsen() {
  plaatsen ??= json("data/plaatsen.json")
    .then(lees)
    .catch((fout) => {
      plaatsen = undefined;
      throw fout;
    });
  return plaatsen;
}

export function leegZoekveld() {
  $("plaats").value = "";
  $("treffers").replaceChildren();
}

// bijKeuze krijgt { lat, lon } en het zoomniveau.
export function startZoekveld(bijKeuze) {
  const veld = $("plaats");
  const lijst = $("treffers");
  const regel = (...inhoud) => el("li", {}, ...inhoud);

  function kies(plaats) {
    veld.blur();
    bijKeuze(plaats, plaats.wijk ? 14 : 13);
    veld.value = plaats.naam;
    meld(T.zoeken.midden(plaats.naam));
  }
  async function toonTreffers() {
    const tekst = veld.value;
    meld("");
    if (tekst.trim().length < 2) return lijst.replaceChildren();
    let gevonden;
    try {
      gevonden = zoek(await laadPlaatsen(), tekst);
    } catch {
      return lijst.replaceChildren(regel(T.zoeken.fout));
    }
    if (tekst !== veld.value) return; // er is intussen verder getypt
    const knop = (plaats) =>
      el("button", { type: "button", onclick: () => kies(plaats) }, plaats.naam, el("small", {}, plaats.bij));
    lijst.replaceChildren(
      ...(gevonden.length ? gevonden.map((plaats) => regel(knop(plaats))) : [regel(T.zoeken.niets)]),
    );
  }

  veld.oninput = toonTreffers;
  veld.onfocus = () => laadPlaatsen().catch(() => {}); // een fout komt in beeld zodra iemand typt
  $("zoek").onsubmit = (e) => {
    e.preventDefault();
    toonTreffers();
  };
  if (veld.value) toonTreffers(); // er is al getypt terwijl de app nog laadde
}
