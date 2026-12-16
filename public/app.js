(() => {
  const $ = (id) => document.getElementById(id);
  const { zones, meta } = window.ZONES, { natura, grens } = window.NATUUR, R = window.REGELS, I = window.INFRA;
  const el = (tag, cls, tekst) => { const n = document.createElement(tag); if (cls) n.className = cls; if (tekst != null) n.textContent = tekst; return n; };
  const tijd = (d, o) => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", ...o }).format(d);
  const WOORD = ["Geen belemmering", "Let op", "Niet vliegen"];
  let punt = null, uren = null, weerfout = "", uur = 0, aanvraag = 0;

  // --- Instellingen ---
  for (const d of window.DRONES) $("drone").add(new Option(d.naam, d.id));
  $("drone").add(new Option("Andere drone (zelf invullen)", "eigen"));
  try { const b = JSON.parse(localStorage.getItem("dronekaart") ?? "{}"); if ([...$("drone").options].some((o) => o.value === b.drone)) $("drone").value = b.drone; else $("drone").value = "mini-4-pro"; if (b.hoogte >= 10 && b.hoogte <= 120) $("hoogte").value = b.hoogte; $("a2").checked = !!b.a2; } catch { $("drone").value = "mini-4-pro"; }

  function keuze() {
    const getal = (id, std) => (Number.isFinite($(id).valueAsNumber) ? $(id).valueAsNumber : std);
    const d = window.DRONES.find((x) => x.id === $("drone").value) ?? { id: "eigen", wind: getal("e-wind", 5), tmin: getal("e-tmin", 0), tmax: getal("e-tmax", 40) };
    const sub = d.id === "eigen" ? $("e-sub").value : d.klasse === "C2" ? ($("a2").checked ? "A2" : "A3") : "A1";
    return { drone: d, sub, hoogte: +$("hoogte").value };
  }
  const SUBTEKST = { A1: "niet boven mensenmenigten", A2: "houd afstand tot mensen", A3: "ver van mensen en bebouwing" };
  function toonInstellingen() {
    const { drone: d, sub, hoogte } = keuze();
    $("eigen").hidden = d.id !== "eigen"; $("a2rij").hidden = d.klasse !== "C2";
    $("hoogteuit").textContent = `${hoogte} m`;
    $("dronefeit").textContent = (d.klasse ? `${d.klasse === "geen" ? "Zonder klasselabel" : `Klasse ${d.klasse}`}, ${d.gewicht}, wind tot ${Math.round(d.wind * 3.6)} km/u. ` : "") + `Subcategorie ${sub}: ${SUBTEKST[sub]}.`;
    try { localStorage.setItem("dronekaart", JSON.stringify({ drone: $("drone").value, hoogte, a2: $("a2").checked })); } catch {}
  }

  // --- Kaart ---
  const kaart = L.map("kaart", { preferCanvas: true, zoomControl: false, minZoom: 7, maxZoom: 17 }).setView([52.15, 5.3], 8);
  L.control.zoom({ position: "bottomright", zoomInTitle: "Inzoomen", zoomOutTitle: "Uitzoomen" }).addTo(kaart);
  L.tileLayer("https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/{z}/{x}/{y}.png", { maxZoom: 19, attribution: 'Kaart &copy; <a href="https://www.kadaster.nl">Kadaster</a>' }).addTo(kaart);
  const ll = (r) => r.map(([x, y]) => [y, x]);
  const natuurlaag = L.layerGroup(natura.map((n) => L.polygon(n.vlakken.map((v) => v.map(ll)), { interactive: false, color: "#3d8a55", weight: 1, fillOpacity: 0.18 }))).addTo(kaart);
  const zonelaag = L.layerGroup().addTo(kaart);
  $("natuuraan").onchange = (e) => (e.target.checked ? (natuurlaag.addTo(kaart), tekenZones()) : natuurlaag.remove());
  function tekenZones() {
    const k = { ...keuze(), datum: new Date() };
    zonelaag.clearLayers();
    const lijst = zones.map((z) => [z, R.zone(z, k)]).filter(([, o]) => o && o.niveau).sort((a, b) => a[1].niveau - b[1].niveau);
    for (const [z, o] of lijst) {
      const s = { interactive: false, color: o.niveau === 2 ? "#c22a2e" : "#c97800", weight: 1.5, fillOpacity: 0.2 };
      zonelaag.addLayer(z.cirkel ? L.circle([z.cirkel[1], z.cirkel[0]], { ...s, radius: z.cirkel[2] }) : L.polygon(z.vlak.map(ll), s));
    }
  }
  // Wegen, spoor en hoogspanning: groot bestand, dus los laden. Tot het er is, geeft de toets 'let op'.
  let infra = null, infraBezig = false;
  const infralaag = L.layerGroup([], { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, Rijkswaterstaat' }).addTo(kaart);
  function laadInfra() {
    if (infra || infraBezig) return;
    infraBezig = true;
    const s = el("script"), klaar = () => { infraBezig = false; s.remove(); toon(); tekenInfra(); };
    s.src = "data/infra.js";
    s.onload = () => { try { infra = I.lees(window.INFRADATA); $("infraversie").textContent = `Wegen: stand ${tijd(new Date(window.INFRADATA.meta.wegen), { dateStyle: "long" })}. Spoor en hoogspanning: ${tijd(new Date(window.INFRADATA.meta.osm), { dateStyle: "long" })}.`; } catch (e) { console.error(e); } klaar(); };
    s.onerror = klaar;
    document.head.append(s);
  }
  const INFRASTIJL = { weg: ["#6a3fb0"], spoor: ["#222"], spoortunnel: ["#222", "5 6"], tram: ["#777"], hoogspanning: ["#0a6fb5"], kabel: ["#0a6fb5", "5 6"], station: ["#0a6fb5"] };
  function tekenInfra() {
    infralaag.clearLayers();
    if (!infra || !$("infraaan").checked || kaart.getZoom() < 12) return;
    const b = kaart.getBounds().pad(0.2);
    for (const [soort, [color, dashArray]] of Object.entries(INFRASTIJL)) {
      const lijnen = I.inBeeld(infra, soort, b.getWest(), b.getSouth(), b.getEast(), b.getNorth()).map(ll);
      if (lijnen.length) infralaag.addLayer(L.polyline(lijnen, { interactive: false, color, dashArray, weight: 2.5, opacity: 0.8 }));
    }
  }
  kaart.on("moveend", tekenInfra);
  $("infraaan").onchange = tekenInfra;
  let pin, cirkel;
  function kies(lat, lon, zoom, marge = 0) {
    punt = { lat, lon, marge };
    cirkel?.remove(); cirkel = marge > 15 ? L.circle([lat, lon], { radius: marge, interactive: false, color: "#17211f", weight: 1, dashArray: "4 4", fillOpacity: 0.06 }).addTo(kaart) : null;
    pin ??= L.marker([lat, lon], { icon: L.divIcon({ className: "pin", iconSize: [22, 22] }), interactive: false, keyboard: false }).addTo(kaart);
    pin.setLatLng([lat, lon]);
    if (zoom) kaart.setView([lat, lon], zoom);
    uren = null; weerfout = ""; uur = 0; laadInfra(); toon(); haalWeer();
    // Op een telefoon staat het oordeel onder de instellingen: schuif het in beeld.
    if (matchMedia("(max-width:800px)").matches) $("oordeel").scrollIntoView({ block: "start" });
  }
  kaart.on("click", (e) => kies(e.latlng.lat, e.latlng.lng));

  // --- Weer ---
  async function json(url) {
    const r = await fetch(url, { referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  async function haalWeer() {
    const nr = ++aanvraag;
    const q = new URLSearchParams({ latitude: punt.lat.toFixed(2), longitude: punt.lon.toFixed(2), models: "knmi_seamless", timeformat: "unixtime", timezone: "GMT", forecast_hours: 36,
      hourly: "temperature_2m,precipitation,precipitation_probability,visibility,wind_speed_10m,wind_speed_80m,wind_speed_100m,wind_speed_120m,wind_gusts_10m" });
    const [w, kp] = await Promise.allSettled([json("https://api.open-meteo.com/v1/forecast?" + q), json("https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json")]);
    if (nr !== aanvraag) return;
    if (w.status === "rejected" || !w.value.hourly?.time?.length) { weerfout = "Het weer kon niet worden opgehaald. Controleer je verbinding en probeer opnieuw."; return toon(); }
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
  function toon() {
    if (!punt) return;
    const k = keuze(), vak = $("oordeel"), { lat, lon, marge } = punt;
    const schuif = $("uren")?.scrollLeft ?? 0;
    vak.replaceChildren();
    const inNL = grens.some((v) => R.inVlak(lon, lat, v));
    const moment = uren ? new Date(uren[uur].t * 1000) : new Date();
    const items = zones.filter((z) => R.raakt(z, lon, lat)).map((z) => ({ naam: z.naam, id: z.id, ...R.zone(z, { ...k, datum: moment }) })).filter((z) => z.uitleg);
    // De gps zit er soms naast: noem ook zones die binnen de foutmarge liggen.
    if (marge) for (const z of zones) {
      const o = R.zone(z, { ...k, datum: moment });
      if (o?.niveau && !R.raakt(z, lon, lat) && R.afstandTot(z, lon, lat) <= marge) items.push({ naam: z.naam, id: z.id, niveau: 1, uitleg: `Mogelijk sta je in deze zone: je locatie is nauwkeurig tot ongeveer ${Math.round(marge)} m. ${o.uitleg}` });
    }
    if (!inNL) items.unshift({ naam: "Buiten de Nederlandse landsgrens", niveau: 2, uitleg: "Deze kaart kent alleen Nederlandse zones. Gebruik de dronekaart van het land zelf." });
    for (const n of natura) if (n.vlakken.some((v) => R.inVlak(lon, lat, v))) items.push({ naam: `Natura 2000: ${n.naam}`, niveau: 1, uitleg: "Hier kunnen extra regels gelden. Vraag het na bij de provincie of de terreinbeheerder." });
    const lijnen = I.toets(infra, lon, lat, k.sub, marge);
    items.push(...lijnen.items);
    items.sort((a, b) => b.niveau - a.niveau);
    const rijen = uren ? R.weer(uren[uur], k.drone, k.hoogte) : null;
    const licht = R.daglicht(uren ? uren[uur].t : Math.floor(Date.now() / 36e5) * 3600);
    const nz = R.ergste(items), nw = rijen ? R.ergste(rijen.filter((r) => r.naam !== "Daglicht")) : 1, n = Math.max(nz, nw, licht.niveau);
    vak.dataset.niveau = n; // vast punt voor de browsertests, los van tekst en opmaak

    const kop = el("div", `kop n${n}`);
    kop.append(el("strong", "", ["Geen belemmering gevonden", "Let op: eerst controleren", "Niet vliegen"][n]));
    const deel = [nz === 2 ? "Op dit punt mag het niet." : nz === 1 ? "Op of vlak bij dit punt gelden voorwaarden." : "Geen actieve beperking gevonden op dit punt.",
      !rijen ? (weerfout ? "Het weer is niet gecontroleerd." : "Het weer wordt opgehaald.") : nw === 2 ? "Het weer valt buiten de limieten." : nw === 1 ? "Het weer vraagt aandacht." : "Het weer valt binnen de limieten."];
    kop.append(el("p", "", deel.join(" ")), el("p", "", licht.uitleg));
    const go = el("p"), a = el("a", "", "Doe de laatste controle in GoDrone"); a.href = "https://map.godrone.nl/"; a.target = "_blank"; a.rel = "noopener"; go.append(a); kop.append(go);
    vak.append(kop, el("h2", "", "Zones op dit punt"));
    if (!items.length) vak.append(el("p", "stil", "Geen zone uit het officiële bestand en geen Natura 2000-gebied."));
    const ul = el("ul", "zones");
    for (const z of items) { const li = el("li"); li.append(el("span", `tag n${z.niveau}`, z.niveau ? WOORD[z.niveau] : "Nu niet actief"), el("b", "", z.naam[0].toUpperCase() + z.naam.slice(1)), el("span", "", z.uitleg)); if (z.id) li.append(el("small", "", ` Zone ${z.id}`)); ul.append(li); }
    vak.append(ul);
    if (lijnen.dichtbij) vak.append(el("p", "stil", `Verder in de buurt: ${lijnen.dichtbij}.`));

    vak.append(el("h2", "", uren ? `Weer ${tijd(moment, { weekday: "long", hour: "2-digit", minute: "2-digit" })}` : "Weer"));
    if (weerfout) { vak.append(el("p", "", weerfout)); const b = el("button", "", "Probeer opnieuw"); b.onclick = () => { weerfout = ""; toon(); haalWeer(); }; vak.append(b); }
    else if (!rijen) vak.append(el("p", "stil", "Weer ophalen..."));
    else {
      const strook = el("div"); strook.id = "uren"; strook.setAttribute("role", "group"); strook.setAttribute("aria-label", "Weer per uur");
      uren.forEach((u, i) => { const nu = R.ergste(R.weer(u, k.drone, k.hoogte)), b = el("button", `n${nu}`); b.type = "button"; b.append(el("b", "", tijd(new Date(u.t * 1000), { hour: "2-digit" }).replace(/\D/g, "") + "u"), ["Goed", "Let op", "Niet"][nu]); b.setAttribute("aria-pressed", i === uur); b.onclick = () => { uur = i; toon(); $("uren").children[i].focus({ preventScroll: true }); }; strook.append(b); });
      const tabel = el("table"), tb = el("tbody");
      for (const r of rijen) { const tr = el("tr"), th = el("th", "", r.naam), w = el("td", "", r.waarde), s = el("td"); th.scope = "row"; if (r.grens) w.append(el("small", "", r.grens)); s.append(el("span", `tag n${r.niveau}`, ["Goed", "Let op", "Niet"][r.niveau])); tr.append(th, w, s); tb.append(tr); }
      tabel.append(tb); vak.append(strook, tabel, el("p", "stil", "Let op begint bij 70% van de windlimiet. Windstoten zijn berekend voor 10 m; hoger zijn ze vaak sterker."));
      strook.scrollLeft = schuif;
    }
    const wet = el("p", "stil", "Buiten de daglichtperiode is vliegen verboden, ook met een knipperlicht op je drone. De tijden zijn in heel Nederland gelijk. "), bron = el("a", "", "Besluit luchtverkeer 2014, artikel 18");
    bron.href = "https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=18"; bron.target = "_blank"; bron.rel = "noopener"; wet.append(bron, "."); vak.append(wet);
    vak.append(el("h2", "", "Dit staat niet op de kaart"));
    const c = el("ul", "check");
    for (const t of ["Tijdelijke vliegverboden (NOTAM's) en evenementen", "Een deel van de ondergrondse hoogspanningskabels, en wegen waarvan de snelheid niet bekend is", "Lokale regels, mensen en obstakels ter plekke"]) c.append(el("li", "", t));
    vak.append(c);
  }

  // --- Zoeken op plaatsnaam ---
  $("zoek").onsubmit = async (e) => {
    e.preventDefault();
    const q = $("plaats").value.trim(), lijst = $("treffers"); lijst.replaceChildren();
    if (!q) return;
    if (/\d/.test(q)) return lijst.append(el("li", "", "Gebruik alleen een plaatsnaam, zonder huisnummer of postcode."));
    try {
      const d = (await json("https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?" + new URLSearchParams({ q, fq: "type:woonplaats", rows: 5, fl: "weergavenaam,centroide_ll" }))).response.docs;
      if (!d.length) lijst.append(el("li", "", "Geen plaats gevonden. Controleer de spelling."));
      for (const p of d) { const li = el("li"), b = el("button", "", p.weergavenaam); b.type = "button"; b.onclick = () => { const [lon, lat] = p.centroide_ll.match(/[\d.]+/g).map(Number); lijst.replaceChildren(); kies(lat, lon, 12); }; li.append(b); lijst.append(li); }
    } catch { lijst.append(el("li", "", "Zoeken lukt nu niet. Tik de plek aan op de kaart.")); }
  };
  // --- Locatie via de browser ---
  let meldklok;
  function meld(t, kort) { clearTimeout(meldklok); $("melding").textContent = t; $("melding").hidden = !t; if (kort) meldklok = setTimeout(() => meld(""), 6000); }
  function bepaalLocatie() {
    if (!isSecureContext) return meld("Je locatie werkt alleen via een beveiligde verbinding (https). Tik de plek aan op de kaart.");
    if (!navigator.geolocation) return meld("Deze browser kan je locatie niet bepalen. Tik de plek aan op de kaart.");
    $("hier").disabled = true; meld("Locatie bepalen...");
    const klaar = () => { $("hier").disabled = false; };
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => { klaar(); meld(`Locatie gevonden, nauwkeurig tot ongeveer ${Math.round(c.accuracy)} m.`, true); kies(c.latitude, c.longitude, c.accuracy > 2000 ? 11 : 14, c.accuracy); },
      (f) => { klaar(); meld(f.code === 1 ? "Je hebt geen toestemming gegeven voor je locatie. Zet dit aan in de browserinstellingen of tik de plek aan op de kaart." : "Je locatie is nu niet te bepalen. Probeer het buiten opnieuw of tik de plek aan op de kaart."); },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }
  $("hier").onclick = bepaalLocatie;
  // Alleen automatisch als je eerder al toestemming gaf; anders vraagt de app het pas na een tik op de knop.
  navigator.permissions?.query({ name: "geolocation" }).then((p) => { if (p.state === "granted" && !punt) bepaalLocatie(); }).catch(() => {});

  if ("serviceWorker" in navigator && isSecureContext && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});

  let wacht;
  $("instellingen").onsubmit = (e) => e.preventDefault();
  $("instellingen").oninput = () => { toonInstellingen(); toon(); clearTimeout(wacht); wacht = setTimeout(tekenZones, 150); };

  const oud = (Date.now() - Date.parse(meta.opgehaald)) / 864e5 > 3 || Date.now() > Date.parse(meta.geldigTot);
  $("versie").textContent = `Zonebestand uitgegeven op ${tijd(new Date(meta.uitgegeven), { dateStyle: "long" })}, opgehaald op ${tijd(new Date(meta.opgehaald), { dateStyle: "long" })}.` + (oud ? " Dit is mogelijk verouderd: gebruik GoDrone tot de zones zijn bijgewerkt." : "");
  if (oud) $("versie").className = "kop n1";
  toonInstellingen(); tekenZones(); laadInfra();
})();
