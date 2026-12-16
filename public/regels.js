// Alle beoordelingsregels op één plek. Niveaus: 0 goed, 1 let op, 2 niet vliegen.
(() => {
  const inRing = (x, y, r) => {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++)
      if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
    return c;
  };
  const inVlak = (x, y, v) => inRing(x, y, v[0]) && !v.slice(1).some((gat) => inRing(x, y, gat));
  const afstand = (x, y, a, b) => {
    const r = Math.PI / 180, h = Math.sin(((y - b) * r) / 2) ** 2 + Math.cos(y * r) * Math.cos(b * r) * Math.sin(((x - a) * r) / 2) ** 2;
    return 12742000 * Math.asin(Math.sqrt(h));
  };
  const raakt = (z, x, y) => (z.cirkel ? afstand(x, y, z.cirkel[0], z.cirkel[1]) <= z.cirkel[2] : inVlak(x, y, z.vlak));

  // Kortste afstand in meters van een punt tot de rand van een zone (0 = erin).
  function afstandTot(z, x, y) {
    if (z.cirkel) return Math.max(0, afstand(x, y, z.cirkel[0], z.cirkel[1]) - z.cirkel[2]);
    if (inVlak(x, y, z.vlak)) return 0;
    const kx = 111320 * Math.cos((y * Math.PI) / 180), ky = 111320;
    let min = Infinity;
    for (const r of z.vlak) for (let i = 1; i < r.length; i++) {
      const ax = (r[i - 1][0] - x) * kx, ay = (r[i - 1][1] - y) * ky, dx = (r[i][0] - r[i - 1][0]) * kx, dy = (r[i][1] - r[i - 1][1]) * ky, l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
      min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
    }
    return min;
  }

  function soort(z) {
    if (/dodenherdenking/i.test(z.naam)) return "dodenherdenking";
    if (/max 30m/i.test(z.regel)) return "max30";
    const verbod = /verboden|niet toegestaan/i.test(z.regel), openToegestaan = /\bOPEN\b/.test(z.conditie);
    if (verbod && openToegestaan) return "tegenstrijdig";
    if (verbod) return "verbod";
    if (openToegestaan) return "voorwaarde";
    return "onbekend";
  }

  // Korte, leesbare naam voor op het scherm. Een naam die hier niet in past, blijft zoals in het zonebestand.
  const netjes = (t) => (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : t);
  const NAMEN = [
    [/^geografische zone van een beveiligd gebied of een locatie met vitale processen.*/i, () => "Beveiligd gebied of vitale locatie"],
    [/^Gebied met verbod vanuit beveiligingsoverwegingen.*/i, () => "Beveiligd gebied"],
    [/^Industriegebied met risicos.*/i, () => "Industriegebied met risico op zware ongevallen"],
    [/^(?:Gebied )?(.+?) Havengebied met risicos.*/i, (m) => `Havengebied ${m[1]}`],
    [/^(E[HD][A-Z]{2}) nabijheid van vliegveld.*/i, (m) => `Vliegveld ${m[1]}`],
    [/^Nabijheid van vliegveld voor bemand luchtverkeer (?:E[HD][A-Z]{2} )?(.+?) CTR$/i, (m) => `Vliegveld ${m[1].split(" ").map(netjes).join(" ")}`],
    [/^CTR Zone (\w+) (?:NL deel )?(.+?)(?: polygoon\d+)?$/i, (m) => `Luchthaven ${m[2]} (CTR-zone ${m[1]})`],
    [/^TRAUMAHELIKOPTER landingsplaats ([^/]+)\/.*/i, (m) => `Landingsplaats traumahelikopter ${netjes(m[1])}`],
    [/^TRAUMAHELIKOPTER en reddingshelikopter landingsplaats (\w+)$/i, (m) => `Landingsplaats trauma- en reddingshelikopter ${m[1]}`],
    [/^GLV \w+ \((.+)\) laagvlieggebied.*/i, (m) => `Laagvlieggebied ${m[1]}`],
    [/^(Laagvliegroute \d+) laagvlieggebied.*/i, (m) => m[1]],
    [/^(.+?) (laagvlieggebied|laagvliegroute) voor bemand luchtverkeer.*/i, (m) => `${m[2][0].toUpperCase()}${m[2].slice(1)} ${m[1]}`],
    [/^Oefengebied externe blusinstallatie helikopters (?:.+: )?(.+)$/i, (m) => `Oefengebied blushelikopters ${m[1]}`],
    [/^Defensie oefengebied (.+?) \((.+?)(?:; RPAS)?\)/i, (m) => `Defensie-oefengebied ${m[2]} (${m[1]})`],
    [/^Defensie oefengebied (.+)$/i, (m) => `Defensie-oefengebied ${m[1]}`],
    [/^(.+) Defensiegebied$/i, (m) => `Defensiegebied ${m[1]}`],
    [/^Verboden gebied tijdens Dodenherdenking 4 mei .*\((.+)\)$/i, (m) => `Dodenherdenking ${m[1]}`],
    [/.*\bEHP25\b.*/, () => "Verboden gebied Kasteel Drakensteijn (EHP25)"],
    [/.*\bEHP26\b.*/, () => "Verboden gebied paleizen en overheidsgebouwen (EHP26)"],
    [/^EHP 30 \((.+?)(?: – onbemand)?\)$/, (m) => `${m[1]} (EHP 30)`],
    [/^Verboden gebied voor al het luchtverkeer (\w+) \((.+)\)$/i, (m) => `Verboden gebied ${m[2]} (${m[1]})`],
    [/^Millieu/, (m) => m.input.replace("Millieu", "Milieu")],
  ];
  function naam(z) {
    for (const [patroon, maak] of NAMEN) { const m = z.naam.match(patroon); if (m) return maak(m); }
    return z.naam;
  }

  // keuze: { sub: "A1"|"A2"|"A3", hoogte: meters, datum: Date }. Geeft null als de zone boven 120 m begint.
  function zone(z, { sub, hoogte, datum }) {
    if (z.onder >= 119) return null;
    const tijden = z.tijden ? " Geldt volgens het zonebestand op bepaalde tijden; deze kaart gaat uit van altijd." : "";
    switch (soort(z)) {
      case "dodenherdenking": {
        const dag = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "numeric" }).format(datum);
        return dag === "4-5" ? { niveau: 2, uitleg: "Vandaag verboden vanwege Dodenherdenking." } : { niveau: 0, uitleg: "Geldt alleen tijdens Dodenherdenking op 4 mei." };
      }
      case "max30": {
        if (sub === "A3") return { niveau: 2, uitleg: "Verboden in subcategorie A3." + tijden };
        const extra = z.type === "REQ_AUTHORIZATION" ? " Soms geldt hier een vliegverbod of is toestemming van Defensie nodig: controleer GoDrone." : "";
        return hoogte > 30
          ? { niveau: 2, uitleg: `Maximaal 30 m boven de grond, jij koos ${hoogte} m.${extra}${tijden}` }
          : { niveau: 1, uitleg: `Maximaal 30 m boven de grond.${extra}${tijden}` };
      }
      case "tegenstrijdig":
        return { niveau: 2, uitleg: "Het zonebestand spreekt zichzelf hier tegen. Vlieg niet tot je dit in GoDrone hebt gecontroleerd." };
      case "voorwaarde":
        // Zone 3 rond een luchthaven: de open categorie mag hier, met deze ene voorwaarde.
        return { niveau: 1, uitleg: /^Neem direct contact op met de politie in geval van verlies van controle/i.test(z.regel) ? "Vliegen mag. Verlies je de controle over je drone, bel dan direct de politie." : z.regel + "." };
      case "verbod":
        return { niveau: 2, uitleg: "Verboden in de open categorie." + tijden };
      default:
        return { niveau: 2, uitleg: "Onbekende regel, dus ga uit van verboden: " + z.regel };
    }
  }

  // Wind op vlieghoogte, rechtlijnig geschat tussen de hoogtes uit het weermodel (km/u).
  function windOp(u, hoogte) {
    const p = [[10, u.w10], [80, u.w80], [100, u.w100], [120, u.w120]].filter((q) => Number.isFinite(q[1]));
    if (!p.length) return NaN;
    for (let i = 1; i < p.length; i++)
      if (hoogte <= p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (hoogte - p[i - 1][0])) / (p[i][0] - p[i - 1][0]);
    return p.at(-1)[1];
  }

  function weer(u, drone, hoogte, nu) {
    const max = drone.wind * 3.6, km = (v) => `${Math.round(v)} km/u`;
    const wind = (v) => (!Number.isFinite(v) ? 1 : v >= max ? 2 : v >= max * 0.7 ? 1 : 0);
    const of = (v, f) => (Number.isFinite(v) ? f(v) : "onbekend");
    const op = windOp(u, hoogte);
    return [
      { naam: "Windstoten (10 m)", waarde: of(u.stoot, km), grens: `max ${km(max)}`, niveau: wind(u.stoot) },
      { naam: `Wind op ${hoogte} m`, waarde: of(op, km), grens: `max ${km(max)}`, niveau: wind(op) },
      { naam: "Regen", waarde: of(u.regen, (v) => `${v.toLocaleString("nl-NL")} mm`) + (Number.isFinite(u.kans) ? `, kans ${u.kans}%` : ""), grens: "droog",
        niveau: u.regen > 0 ? 2 : !Number.isFinite(u.regen) || u.kans >= 30 ? 1 : 0 },
      { naam: "Temperatuur", waarde: of(u.temp, (v) => `${Math.round(v)} °C`), grens: `${drone.tmin} tot ${drone.tmax} °C`,
        niveau: !Number.isFinite(u.temp) ? 1 : u.temp < drone.tmin || u.temp > drone.tmax ? 2 : u.temp < drone.tmin + 5 || u.temp > drone.tmax - 5 ? 1 : 0 },
      { naam: "Zicht", waarde: of(u.zicht, (v) => (v >= 20000 ? "20+ km" : `${(v / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} km`)), grens: "vanaf 5 km",
        niveau: u.zicht < 1500 ? 2 : !(u.zicht >= 5000) ? 1 : 0 },
      { naam: "Zonnestorm (Kp)", waarde: of(u.kp, (v) => v.toLocaleString("nl-NL", { maximumFractionDigits: 1 })), grens: "Kp onder 5", niveau: u.kp < 5 ? 0 : 1 },
      daglicht(u.t, nu),
    ];
  }

  // Mag je vliegen in het uur vanaf t (seconden)? Buiten de daglichtperiode niet, met geen enkele drone of lamp: zie daglicht.js.
  // Valt de grens in dit uur, dan is het 1 met de tijd erbij. Van het lopende uur telt alleen wat er vanaf nu nog van over is.
  function daglicht(t, nu = Date.now()) {
    if (!Number.isFinite(t)) return { naam: "Daglicht", waarde: "onbekend", grens: "", niveau: 1, uitleg: "De daglichtperiode is onbekend." };
    const { van, tot } = DAGLICHT.periode(new Date(t * 1000)), eind = t * 1000 + 3600000, begin = nu < eind ? Math.max(t * 1000, nu) : t * 1000;
    const buiten = begin >= tot || eind <= van, p = begin >= tot ? DAGLICHT.periode(new Date(tot + 86400000)) : { van, tot };
    const dag = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", weekday: "long", day: "numeric", month: "long" }).format(p.van);
    return { uitleg: `${buiten ? "Te donker. Vliegen mag weer" : "Vliegen mag"} ${dag} van ${DAGLICHT.klok(p.van)} tot ${DAGLICHT.klok(p.tot)} uur.`,
      naam: "Daglicht", grens: `${DAGLICHT.klok(van)} tot ${DAGLICHT.klok(tot)} uur`, niveau: buiten ? 2 : begin < van || eind > tot ? 1 : 0,
      waarde: begin >= tot ? "te laat" : eind <= van ? "te vroeg" : begin < van ? `mag vanaf ${DAGLICHT.klok(van)}` : eind > tot ? `land voor ${DAGLICHT.klok(tot)}` : "licht" };
  }
  const ergste = (lijst) => lijst.reduce((m, r) => Math.max(m, r.niveau), 0);
  globalThis.REGELS = { raakt, afstandTot, inVlak, soort, naam, zone, weer, daglicht, windOp, ergste };
})();
