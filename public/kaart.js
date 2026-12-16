// De kaart met alle lagen. Rekent zelf niets uit: de kleuren volgen uit regels.js.
/* global L -- Leaflet staat als gewoon script in index.html */
import { inBeeld } from "./infrastructuur.js";
import { zone } from "./regels.js";
import { $ } from "./scherm.js";
import T from "./teksten.js";

const TEGELS = "https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/{z}/{x}/{y}.png";
const VLAK = { interactive: false, stroke: false, fillOpacity: 1 };
const ZONEKLEUR = { 1: "#f59b00", 2: "#b8000b" };
// Per soort lijn: de schakelaar in de legenda, de kleur en (onder de grond) streepjes.
const LIJNSTIJL = {
  weg: ["wegaan", "#6a3fb0"],
  spoor: ["spooraan", "#222"],
  spoortunnel: ["spooraan", "#222", "5 6"],
  tram: ["spooraan", "#777"],
  hoogspanning: ["stroomaan", "#0a6fb5"],
  kabel: ["stroomaan", "#0a6fb5", "5 6"],
  station: ["stroomaan", "#0a6fb5"],
};
const LIJNEN_VANAF_ZOOM = 12;
// De gegevens hebben [lengte, breedte], Leaflet wil het andersom.
const omgekeerd = (lijn) => lijn.map(([x, y]) => [y, x]);

export function maakKaart({ natura, bijTik }) {
  const kaart = L.map("kaart", { preferCanvas: true, zoomControl: false, minZoom: 7, maxZoom: 17 });
  kaart.setView([52.15, 5.3], 8);
  kaart.attributionControl.setPrefix(false);
  L.control.zoom({ position: "bottomright", zoomInTitle: T.kaart.in, zoomOutTitle: T.kaart.uit }).addTo(kaart);
  const kadaster = 'Kaart &copy; <a href="https://www.kadaster.nl">Kadaster</a>';
  const achtergrond = L.tileLayer(TEGELS, { maxZoom: 19, attribution: kadaster });
  achtergrond.on("tileerror", () => ($("kaartfout").hidden = false));
  achtergrond.on("tileload", () => ($("kaartfout").hidden = true));
  achtergrond.addTo(kaart);

  // Alle zones delen één laag en zijn zelf dekkend: waar ze overlappen wint het zwaarste niveau.
  // Pas de laag is doorzichtig (zie style.css).
  kaart.createPane("natuur");
  kaart.createPane("zones");
  const natuurstijl = { ...VLAK, pane: "natuur", color: "#2f8f4e" };
  const natuurvlak = ({ vlakken }) =>
    L.polygon(
      vlakken.map((vlak) => vlak.map(omgekeerd)),
      natuurstijl,
    );
  const natuurlaag = L.layerGroup(natura.map(natuurvlak)).addTo(kaart);
  const zonelaag = L.layerGroup().addTo(kaart);
  const osm = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, Rijkswaterstaat';
  const lijnenlaag = L.layerGroup([], { attribution: osm }).addTo(kaart);

  function tekenZones(zones, keuze) {
    zonelaag.clearLayers();
    const beperkt = zones
      .map((z) => ({ z, niveau: zone(z, keuze)?.niveau }))
      .filter(({ niveau }) => niveau)
      .sort((a, b) => a.niveau - b.niveau);
    for (const { z, niveau } of beperkt) {
      const stijl = { ...VLAK, pane: "zones", color: ZONEKLEUR[niveau] };
      const [lon, lat, radius] = z.cirkel ?? [];
      zonelaag.addLayer(
        z.cirkel ? L.circle([lat, lon], { ...stijl, radius }) : L.polygon(z.vlak.map(omgekeerd), stijl),
      );
    }
  }

  let infra = null;
  function tekenLijnen() {
    lijnenlaag.clearLayers();
    const zoom = kaart.getZoom();
    $("zoomtip").hidden = zoom >= LIJNEN_VANAF_ZOOM;
    if (!infra || zoom < LIJNEN_VANAF_ZOOM) return;
    const rand = kaart.getBounds().pad(0.2);
    const uitsnede = [rand.getWest(), rand.getSouth(), rand.getEast(), rand.getNorth()];
    for (const [soort, [schakelaar, color, dashArray]] of Object.entries(LIJNSTIJL)) {
      if (!$(schakelaar).checked) continue;
      const lijnen = inBeeld(infra, soort, ...uitsnede).map(omgekeerd);
      const stijl = { interactive: false, color, dashArray, weight: zoom < 14 ? 1.5 : 2.5, opacity: 0.8 };
      if (lijnen.length) lijnenlaag.addLayer(L.polyline(lijnen, stijl));
    }
  }
  function zetLijnen(nieuw) {
    infra = nieuw;
    tekenLijnen();
  }

  let pin, foutmarge;
  function zetPlek({ lat, lon, marge }, zoom) {
    foutmarge?.remove();
    const stijl = { interactive: false, color: "#17211f", weight: 1, dashArray: "4 4", fillOpacity: 0.06 };
    foutmarge = marge > 15 ? L.circle([lat, lon], { ...stijl, radius: marge }).addTo(kaart) : null;
    const icon = L.divIcon({ className: "pin", iconSize: [22, 22] });
    pin ??= L.marker([lat, lon], { icon, interactive: false, keyboard: false }).addTo(kaart);
    pin.setLatLng([lat, lon]);
    if (zoom) kaart.setView([lat, lon], zoom);
  }

  kaart.on("moveend", tekenLijnen);
  kaart.on("click", ({ latlng }) => bijTik(latlng.lat, latlng.lng));
  for (const id of ["wegaan", "spooraan", "stroomaan"]) $(id).onchange = tekenLijnen;
  $("natuuraan").onchange = (e) => (e.target.checked ? natuurlaag.addTo(kaart) : natuurlaag.remove());
  return { tekenZones, zetLijnen, zetPlek };
}
