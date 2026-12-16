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

  // keuze: { sub: "A1"|"A2"|"A3", hoogte: meters, datum: Date }. Geeft null als de zone boven 120 m begint.
  function zone(z, { sub, hoogte, datum }) {
    if (z.onder >= 119) return null;
    const tijden = z.tijden ? " In het bestand staan ook tijden; deze kaart gaat uit van altijd." : "";
    switch (soort(z)) {
      case "dodenherdenking": {
        const dag = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "numeric" }).format(datum);
        return dag === "4-5" ? { niveau: 2, uitleg: "Vandaag verboden vanwege Dodenherdenking." } : { niveau: 0, uitleg: "Geldt alleen tijdens Dodenherdenking op 4 mei." };
      }
      case "max30": {
        if (sub === "A3") return { niveau: 2, uitleg: "In subcategorie A3 mag je hier niet vliegen." + tijden };
        const extra = z.type === "REQ_AUTHORIZATION" ? " Het bestand noemt ook toestemming van Defensie: controleer GoDrone." : "";
        return hoogte > 30
          ? { niveau: 2, uitleg: `Hier mag je maximaal 30 m hoog, jij koos ${hoogte} m.${extra}${tijden}` }
          : { niveau: 1, uitleg: `Maximaal 30 m boven de grond.${extra}${tijden}` };
      }
      case "tegenstrijdig":
        return { niveau: 2, uitleg: "De bronnen spreken elkaar tegen: volgens het zonebestand verboden, volgens uitleg van de nieuwe regels toegestaan. Niet vliegen tot je dit in GoDrone hebt gecontroleerd." };
      case "voorwaarde":
        return { niveau: 1, uitleg: z.regel + "." };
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
      { naam: "Zicht", waarde: of(u.zicht, (v) => (v >= 20000 ? "20+ km" : `${(v / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} km`)), grens: "5 km of meer",
        niveau: u.zicht < 1500 ? 2 : !(u.zicht >= 5000) ? 1 : 0 },
      { naam: "Kp-index", waarde: of(u.kp, (v) => v.toLocaleString("nl-NL", { maximumFractionDigits: 1 })), grens: "onder 5", niveau: u.kp < 5 ? 0 : 1 },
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
    return { uitleg: `${buiten ? "Dit uur valt buiten de daglichtperiode. De volgende is" : "Vliegen mag alleen bij daglicht:"} ${dag} van ${DAGLICHT.klok(p.van)} tot ${DAGLICHT.klok(p.tot)} uur.`,
      naam: "Daglicht", grens: `${DAGLICHT.klok(van)} tot ${DAGLICHT.klok(tot)} uur`, niveau: buiten ? 2 : begin < van || eind > tot ? 1 : 0,
      waarde: begin >= tot ? "te laat" : eind <= van ? "te vroeg" : begin < van ? `mag vanaf ${DAGLICHT.klok(van)}` : eind > tot ? `land voor ${DAGLICHT.klok(tot)}` : "licht" };
  }
  const ergste = (lijst) => lijst.reduce((m, r) => Math.max(m, r.niveau), 0);
  globalThis.REGELS = { raakt, afstandTot, inVlak, soort, zone, weer, daglicht, windOp, ergste };
})();
