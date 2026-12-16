// Drone en hoogte: het formulier, de keuze daaruit en het onthouden in de browser.
import DRONES from "./drones.js";
import { $ } from "./scherm.js";
import T, { zinnen } from "./teksten.js";

const EIGEN = "eigen";
// Deze velden onthoudt de browser. Een bewaarde waarde die niet (meer) kan, wordt weer de standaard.
const VELDEN = { drone: "drone", hoogte: "hoogte", wind: "e-wind", tmin: "e-tmin", tmax: "e-tmax", sub: "e-sub" };

function zetBewaarde() {
  try {
    const bewaard = JSON.parse(localStorage.getItem("dronekaart")) ?? {};
    for (const [naam, id] of Object.entries(VELDEN)) {
      const veld = $(id);
      const standaard = veld.value;
      veld.value = bewaard[naam] ?? standaard;
      if (!veld.value || !veld.validity.valid) veld.value = standaard;
    }
    $("a2").checked = !!bewaard.a2;
  } catch {
    // Opslag staat uit of is onleesbaar: dan gelden de standaardwaarden.
  }
}
function bewaar() {
  const waarden = Object.entries(VELDEN).map(([naam, id]) => [naam, $(id).value]);
  try {
    localStorage.setItem("dronekaart", JSON.stringify({ ...Object.fromEntries(waarden), a2: $("a2").checked }));
  } catch {
    // Opslag staat uit of is vol: de app werkt gewoon door.
  }
}

// Een leeg veld telt als een voorzichtige waarde.
const getal = (id, anders) => (Number.isFinite($(id).valueAsNumber) ? $(id).valueAsNumber : anders);
const eigenDrone = () => ({ id: EIGEN, wind: getal("e-wind", 5), tmin: getal("e-tmin", 0), tmax: getal("e-tmax", 40) });

function subcategorie(drone) {
  if (drone.id === EIGEN) return $("e-sub").value;
  if (drone.klasse === "C2") return $("a2").checked ? "A2" : "A3";
  return "A1";
}
// De keuze waarmee de regels rekenen: drone, subcategorie en hoogte in meters.
export function keuze() {
  const drone = DRONES.find((d) => d.id === $("drone").value) ?? eigenDrone();
  return { drone, sub: subcategorie(drone), hoogte: Number($("hoogte").value) };
}

function toon() {
  const { drone, sub, hoogte } = keuze();
  const gewicht = drone.gewicht?.replace("<", T.drone.onder);
  const naam = $("drone").selectedOptions[0].text.replace(/ \(.*/, "");
  $("eigen").hidden = drone.id !== EIGEN;
  $("a2rij").hidden = drone.klasse !== "C2";
  $("hoogteuit").textContent = `${hoogte} m`;
  $("dronefeit").textContent = zinnen(
    drone.klasse && T.drone.feiten(T.drone.label(drone.klasse), gewicht),
    T.drone.wind(Math.round(drone.wind * 3.6)),
    T.drone.subcategorie(sub, T.drone.sub[sub]),
  );
  $("samenvatting").textContent = T.drone.samenvatting(naam, hoogte);
  $("subregel").textContent = `${sub}: ${T.drone.sub[sub]}`;
}

export function startInstellingen(bijWijziging) {
  for (const { naam, id } of DRONES) $("drone").add(new Option(naam, id));
  $("drone").add(new Option(T.drone.eigen, EIGEN));
  $("drone").value = "mini-4-pro";
  zetBewaarde();
  toon();
  $("instellingen").onsubmit = (e) => e.preventDefault();
  $("instellingen").oninput = () => {
    toon();
    bewaar();
    bijWijziging();
  };
}
