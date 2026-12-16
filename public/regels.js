// Alle beoordelingsregels op één plek. Niveaus: 0 goed, 1 let op, 2 niet vliegen.
import { klok, periode } from "./daglicht.js";
import { afstand, inVlak, totLijn } from "./meetkunde.js";
import T, { zinnen } from "./teksten.js";

const raakt = (z, x, y) => (z.cirkel ? afstand(x, y, z.cirkel[0], z.cirkel[1]) <= z.cirkel[2] : inVlak(x, y, z.vlak));

// Kortste afstand in meters van een punt tot de rand van een zone (0 = erin).
function afstandTot(z, x, y) {
  if (z.cirkel) return Math.max(0, afstand(x, y, z.cirkel[0], z.cirkel[1]) - z.cirkel[2]);
  if (inVlak(x, y, z.vlak)) return 0;
  return Math.min(...z.vlak.map((r) => totLijn(x, y, r)));
}

function soort(z) {
  if (/dodenherdenking/i.test(z.naam)) return "dodenherdenking";
  if (/max 30m/i.test(z.regel)) return "max30";
  const verbod = /verboden|niet toegestaan/i.test(z.regel),
    openToegestaan = /\bOPEN\b/.test(z.conditie);
  if (verbod && openToegestaan) return "tegenstrijdig";
  if (verbod) return "verbod";
  if (openToegestaan) return "voorwaarde";
  return "onbekend";
}

// Korte, leesbare naam voor op het scherm. Een naam die hier niet in past, blijft zoals in het zonebestand.
const netjes = (t) =>
  t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : t;
const NAMEN = [
  [
    /^geografische zone van een beveiligd gebied of een locatie met vitale processen.*/i,
    () => "Beveiligd gebied of vitale locatie",
  ],
  [/^Gebied met verbod vanuit beveiligingsoverwegingen.*/i, () => "Beveiligd gebied"],
  [/^Industriegebied met risicos.*/i, () => "Industriegebied met risico op zware ongevallen"],
  [/^(?:Gebied )?(.+?) Havengebied met risicos.*/i, (m) => `Havengebied ${m[1]}`],
  [/^(E[HD][A-Z]{2}) nabijheid van vliegveld.*/i, (m) => `Luchthaven ${m[1]}`],
  [
    /^Nabijheid van vliegveld voor bemand luchtverkeer (?:E[HD][A-Z]{2} )?(.+?) CTR$/i,
    (m) => `Luchthaven ${m[1].split(" ").map(netjes).join(" ")}`,
  ],
  [/^CTR Zone (\w+) (?:NL deel )?(.+?)(?: polygoon\d+)?$/i, (m) => `Luchthaven ${m[2]} (CTR-zone ${m[1]})`],
  [/^TRAUMAHELIKOPTER landingsplaats ([^/]+)\/.*/i, (m) => `Landingsplaats traumahelikopter ${netjes(m[1])}`],
  [
    /^TRAUMAHELIKOPTER en reddingshelikopter landingsplaats (\w+)$/i,
    (m) => `Landingsplaats trauma- en reddingshelikopter ${m[1]}`,
  ],
  [/^GLV \w+ \((.+)\) laagvlieggebied.*/i, (m) => `Laagvlieggebied ${m[1]}`],
  [/^(Laagvliegroute \d+) laagvlieggebied.*/i, (m) => m[1]],
  [
    /^(.+?) (laagvlieggebied|laagvliegroute) voor bemand luchtverkeer.*/i,
    (m) => `${m[2][0].toUpperCase()}${m[2].slice(1)} ${m[1]}`,
  ],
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
  for (const [patroon, maak] of NAMEN) {
    const m = z.naam.match(patroon);
    if (m) return maak(m);
  }
  return z.naam;
}

// keuze: { sub: "A1"|"A2"|"A3", hoogte: meters, datum: Date }. Geeft null als de zone boven 120 m begint.
function zone(z, { sub, hoogte, datum }) {
  if (z.onder >= 119) return null;
  const tijden = z.tijden && T.zone.tijden;
  switch (soort(z)) {
    case "dodenherdenking": {
      const dag = new Intl.DateTimeFormat("nl-NL", {
        timeZone: "Europe/Amsterdam",
        day: "numeric",
        month: "numeric",
      }).format(datum);
      return dag === "4-5"
        ? { niveau: 2, uitleg: T.zone.dodenherdenkingNu }
        : { niveau: 0, uitleg: T.zone.dodenherdenking };
    }
    case "max30": {
      if (sub === "A3") return { niveau: 2, uitleg: zinnen(T.zone.verbodenA3, tijden) };
      const extra = z.type === "REQ_AUTHORIZATION" && T.zone.defensie,
        laag = hoogte <= 30;
      return { niveau: laag ? 1 : 2, uitleg: zinnen(T.zone.max30, !laag && T.zone.teHoog(hoogte), extra, tijden) };
    }
    case "tegenstrijdig":
      return { niveau: 2, uitleg: T.zone.tegenstrijdig };
    case "voorwaarde":
      // Zone 3 rond een luchthaven: de open categorie mag hier, met deze ene voorwaarde.
      return {
        niveau: 1,
        uitleg: /^Neem direct contact op met de politie in geval van verlies van controle/i.test(z.regel)
          ? T.zone.politie
          : z.regel + ".",
      };
    case "verbod":
      return { niveau: 2, uitleg: zinnen(T.zone.verboden, tijden) };
    default:
      return { niveau: 2, uitleg: T.zone.onbekend(z.regel) };
  }
}

// Wind op vlieghoogte, rechtlijnig geschat tussen de hoogtes uit het weermodel (km/u).
// Ontbreekt de wind op of boven die hoogte, dan is hij onbekend: lager waait het meestal minder.
function windOp(u, hoogte) {
  const p = [
    [10, u.w10],
    [80, u.w80],
    [100, u.w100],
    [120, u.w120],
  ].filter((q) => Number.isFinite(q[1]));
  if (hoogte <= p[0]?.[0]) return p[0][1];
  for (let i = 1; i < p.length; i++)
    if (hoogte <= p[i][0])
      return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (hoogte - p[i - 1][0])) / (p[i][0] - p[i - 1][0]);
  return NaN;
}

// licht: deze rij gaat over daglicht, niet over het weer. kort: de naam voor in het oordeel.
function weer(u, drone, hoogte, nu) {
  const max = drone.wind * 3.6,
    km = (v) => `${Math.round(v)} km/u`;
  const wind = (v) => (!Number.isFinite(v) ? 1 : v >= max ? 2 : v >= max * 0.7 ? 1 : 0);
  const of = (v, f) => (Number.isFinite(v) ? f(v) : T.onbekend);
  const op = windOp(u, hoogte);
  return [
    {
      naam: T.weer.stotenOp,
      kort: T.weer.stoten,
      waarde: of(u.stoot, km),
      grens: T.weer.max(km(max)),
      niveau: wind(u.stoot),
    },
    { naam: T.weer.wind(hoogte), waarde: of(op, km), grens: T.weer.max(km(max)), niveau: wind(op) },
    {
      naam: T.weer.regen,
      waarde:
        of(u.regen, (v) => `${v.toLocaleString("nl-NL")} mm`) + (Number.isFinite(u.kans) ? T.weer.kans(u.kans) : ""),
      grens: T.weer.droog,
      niveau: u.regen > 0 ? 2 : !Number.isFinite(u.regen) || !(u.kans < 30) ? 1 : 0,
    },
    {
      naam: T.weer.temperatuur,
      waarde: of(u.temp, (v) => `${Math.round(v)} °C`),
      grens: T.weer.graden(drone.tmin, drone.tmax),
      niveau: !Number.isFinite(u.temp)
        ? 1
        : u.temp < drone.tmin || u.temp > drone.tmax
          ? 2
          : u.temp < drone.tmin + 5 || u.temp > drone.tmax - 5
            ? 1
            : 0,
    },
    {
      naam: T.weer.zicht,
      waarde: of(u.zicht, (v) =>
        v >= 20000 ? "20+ km" : `${(v / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} km`,
      ),
      grens: T.weer.zichtGrens,
      niveau: u.zicht < 1500 ? 2 : !(u.zicht >= 5000) ? 1 : 0,
    },
    {
      naam: T.weer.zonnestorm,
      waarde: of(u.kp, (v) => v.toLocaleString("nl-NL", { maximumFractionDigits: 1 })),
      grens: T.weer.kpGrens,
      niveau: u.kp < 5 ? 0 : 1,
    },
    daglicht(u.t, nu),
  ];
}

// Mag je vliegen in het uur vanaf t (seconden)? Buiten de daglichtperiode niet, met geen enkele drone of lamp: zie daglicht.js.
// Valt de grens in dit uur, dan is het 1 met de tijd erbij. Van het lopende uur telt alleen wat er vanaf nu nog van over is.
function daglicht(t, nu = Date.now()) {
  if (!Number.isFinite(t))
    return {
      licht: true,
      naam: T.licht.naam,
      waarde: T.onbekend,
      grens: "",
      niveau: 1,
      uitleg: T.licht.periodeOnbekend,
    };
  const { van, tot } = periode(new Date(t * 1000)),
    eind = t * 1000 + 3600000,
    begin = nu < eind ? Math.max(t * 1000, nu) : t * 1000;
  const buiten = begin >= tot || eind <= van,
    p = begin >= tot ? periode(new Date(tot + 86400000)) : { van, tot };
  const dag = new Intl.DateTimeFormat("nl-NL", {
    timeZone: "Europe/Amsterdam",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(p.van);
  return {
    licht: true,
    uitleg: (buiten ? T.licht.magWeer : T.licht.mag)(dag, klok(p.van), klok(p.tot)),
    naam: T.licht.naam,
    grens: T.licht.periode(klok(van), klok(tot)),
    niveau: buiten ? 2 : begin < van || eind > tot ? 1 : 0,
    waarde:
      begin >= tot
        ? T.licht.teLaat
        : eind <= van
          ? T.licht.teVroeg
          : begin < van
            ? T.licht.vanaf(klok(van))
            : eind > tot
              ? T.licht.landVoor(klok(tot))
              : T.licht.goed,
  };
}
const ergste = (lijst) => lijst.reduce((m, r) => Math.max(m, r.niveau), 0);
export { raakt, afstandTot, soort, naam, zone, weer, daglicht, windOp, ergste };
