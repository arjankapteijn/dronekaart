// De knop 'Mijn locatie'. De locatie blijft in de browser.
import { $, meld } from "./scherm.js";
import T from "./teksten.js";

// bijLocatie krijgt { lat, lon, marge } en het zoomniveau. magVanzelf zegt of er nog geen plek gekozen is.
export function startLocatie(bijLocatie, magVanzelf) {
  const knop = $("hier");

  function gevonden({ coords: { latitude: lat, longitude: lon, accuracy: marge } }) {
    knop.disabled = false;
    const meters = Math.round(marge);
    // Een onnauwkeurige locatie blijft gemeld tot je zelf een plek kiest.
    if (meters > 100) meld(T.locatie.onnauwkeurig(meters));
    else meld(T.locatie.goed(meters), { kort: true });
    bijLocatie({ lat, lon, marge }, marge > 2000 ? 11 : 14);
  }
  function mislukt(fout) {
    knop.disabled = false;
    meld(fout.code === fout.PERMISSION_DENIED ? T.locatie.toestemming : T.locatie.mislukt);
  }
  function bepaal() {
    if (!isSecureContext || !navigator.geolocation) return meld(T.locatie.browser);
    knop.disabled = true;
    $("treffers").replaceChildren();
    meld(T.locatie.bezig);
    navigator.geolocation.getCurrentPosition(gevonden, mislukt, {
      enableHighAccuracy: true,
      timeout: 20_000,
      maximumAge: 0,
    });
  }

  knop.onclick = bepaal;
  // Alleen vanzelf als je eerder al toestemming gaf; anders vraagt de app het pas na een tik op de knop.
  navigator.permissions
    ?.query({ name: "geolocation" })
    .then(({ state }) => state === "granted" && magVanzelf() && bepaal())
    .catch(() => {}); // niet elke browser kent deze vraag
}
