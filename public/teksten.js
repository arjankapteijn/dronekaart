// Alle teksten die de code op het scherm zet. De vaste tekst van de pagina staat in index.html, de namen van de zones in regels.js.
// Schrijf korte zinnen en gebruik de vaste woorden uit de README; test/teksten.test.js controleert die woorden.
// Zinnen die op meer plekken terugkomen staan hier één keer.
const TIK = "Tik op de kaart.",
  TIK_PLEK = "Tik op de kaart voor je eigen plek.",
  GODRONE = "Controleer dit in GoDrone.";
// Plakt losse zinnen aan elkaar en slaat lege over.
export const zinnen = (...z) => z.filter(Boolean).join(" ");

export default {
  niveau: ["Goed", "Let op", "Niet vliegen"],
  onbekend: "onbekend",
  laden: "Ophalen...",

  // Oordeel bovenaan
  oordeel: {
    goed: "Geen beperking gevonden",
    plek: "Plek",
    licht: "Licht",
    tijd: "Tijd",
    plekGoed: "Geen beperking",
    weerGoed: "Binnen de limieten van je drone",
    weerOnbekend: "Niet gecontroleerd",
    weerOpnieuw: "Weer opnieuw ophalen",
    enNog: (n) => ` en nog ${n}`,
    godrone: "Controleer tijdelijke vliegverboden in GoDrone",
  },

  // Drone en hoogte
  drone: {
    eigen: "Andere drone (zelf invullen)",
    label: (klasse) => (klasse === "geen" ? "Zonder Cx-label" : `${klasse}-label`),
    onder: "onder",
    feiten: (label, gewicht) => `${label}, ${gewicht}.`,
    wind: (kmu) => `Wind tot ${kmu} km/u.`,
    subcategorie: (sub, uitleg) => `Subcategorie ${sub}: ${uitleg}.`,
    sub: {
      A1: "vlieg niet boven mensenmenigten",
      A2: "vlieg niet boven mensen en houd afstand",
      A3: "blijf ver van mensen en bebouwing",
    },
    samenvatting: (naam, hoogte) => `${naam}, ${hoogte} m hoog`,
  },

  kaart: { in: "Inzoomen", uit: "Uitzoomen" },

  // Op deze plek
  plek: {
    kop: "Op deze plek",
    niets: "Hier is geen zone of Natura 2000-gebied. De afstand tot wegen, spoor en hoogspanning is groot genoeg.",
    zone: (id) => ` Zone ${id}`,
    nietActief: "Nu niet actief",
    dichtbij: (lijst) => `In de buurt: ${lijst}.`,
    misschien: "Mogelijk ben je in deze zone.",
    buitenland: {
      naam: "Buiten de Nederlandse landsgrens",
      uitleg: "De app kent alleen Nederland. Gebruik de dronekaart van dat land.",
    },
    landsgrens: {
      naam: "Vlak bij de landsgrens",
      uitleg: "Over de grens gelden andere regels. Gebruik daar de dronekaart van dat land.",
    },
    natura: (naam) => ({
      naam: `Natura 2000: ${naam}`,
      uitleg: "Soms is vliegen hier verboden. Vraag dit aan de provincie of gebiedsbeheerder.",
    }),
    bebouwing: {
      naam: "Afstand tot bebouwing",
      uitleg:
        "Blijf in A3 minstens 150 m van woon-, winkel-, industrie- en recreatiegebieden. Deze gebieden staan niet op de kaart. Controleer dit zelf.",
    },
    verouderd: { naam: "Zones mogelijk verouderd", uitleg: `Een nieuw verbod ontbreekt misschien. ${GODRONE}` },
  },

  // Regels van de zones
  zone: {
    tijden: "Dit geldt op bepaalde tijden. De app gaat voor de zekerheid uit van altijd.",
    dodenherdenkingNu: "Vandaag verboden vanwege Dodenherdenking.",
    dodenherdenking: "Dit verbod geldt alleen tijdens Dodenherdenking op 4 mei.",
    verbodenA3: "Verboden in subcategorie A3.",
    defensie: `Soms is vliegen hier verboden of heb je toestemming van Defensie nodig. ${GODRONE}`,
    max30: "Vlieg hier maximaal 30 m boven de grond.",
    teHoog: (hoogte) => `Je koos ${hoogte} m.`,
    tegenstrijdig: `De gegevens over deze zone spreken elkaar tegen. ${GODRONE}`,
    politie: "Vliegen mag. Verlies je de controle over je drone? Bel dan direct de politie (0900-8844).",
    verboden: "Verboden in de open categorie.",
    onbekend: (regel) => `De app kent deze regel niet. Ga uit van een verbod. De regel is: ${regel}`,
  },

  // Wegen, spoor en hoogspanning
  lijnen: {
    weg: { naam: "Weg vanaf 80 km/u", extra: "Autosnelwegen en autowegen tellen altijd mee." },
    spoor: { naam: "Spoorlijn", extra: "Metro en sneltram tellen mee." },
    spoortunnel: { naam: "Spoorlijn in een tunnel", extra: "De regel geldt ook boven een tunnel." },
    tram: { naam: "Tramlijn", extra: "De wet zegt niet of een tram als spoor telt. Houd deze afstand aan." },
    hoogspanning: { naam: "Hoogspanningslijn" },
    kabel: {
      naam: "Ondergrondse hoogspanningskabel",
      extra:
        "De wet noemt geen uitzondering voor ondergrondse kabels. De uitleg van TenneT gaat alleen over bovengrondse lijnen.",
    },
    station: { naam: "Hoogspanningsstation" },
  },
  afstand: {
    ontbreekt: {
      naam: "Wegen, spoor en hoogspanning niet gecontroleerd",
      uitleg: `De app heeft deze gegevens nog niet opgehaald. ${GODRONE}`,
    },
    misschien: "Mogelijk ben je te dichtbij.",
    regel: (afstand, sub, grens) => `De afstand is ongeveer ${afstand}. In ${sub} moet dit minstens ${grens} m zijn.`,
    marge: (m) => `De app telt ${m} m extra, want de kaart meet vanaf het midden.`,
    op: (naam, afstand) => `${naam} op ${afstand}`,
  },

  // Weer en daglicht
  weer: {
    kop: "Weer",
    fout: "De app kan het weer niet ophalen. Controleer je verbinding.",
    perUur: "Weer per uur",
    nu: "Nu",
    uur: (u) => `${u}u`,
    stoten: "Windstoten",
    stotenOp: "Windstoten op 10 m",
    wind: (hoogte) => `Wind op ${hoogte} m`,
    max: (wind) => `max ${wind}`,
    regen: "Regen",
    droog: "droog",
    kans: (p) => `, kans ${p}%`,
    temperatuur: "Temperatuur",
    graden: (min, max) => `${min} tot ${max} °C`,
    zicht: "Zicht",
    zichtGrens: "vanaf 5 km",
    zonnestorm: "Zonnestorm (Kp)",
    kpGrens: "Kp onder 5",
    uitleg:
      "Tussen huizen en bomen voel je minder wind. Hoger waait het harder. 'Let op' begint bij 70% van de windlimiet.",
    bron: "Bron: ",
  },
  licht: {
    naam: "Daglicht",
    periodeOnbekend: "De daglichtperiode is onbekend.",
    periode: (van, tot) => `${van} tot ${tot} uur`,
    mag: (dag, van, tot) => `Vliegen mag ${dag} van ${van} tot ${tot} uur.`,
    magWeer: (dag, van, tot) => `Te donker. Vliegen mag weer ${dag} van ${van} tot ${tot} uur.`,
    teLaat: "te laat",
    teVroeg: "te vroeg",
    goed: "licht",
    vanaf: (tijd) => `mag vanaf ${tijd}`,
    landVoor: (tijd) => `land voor ${tijd}`,
    verbod: "In het donker vliegen is verboden, ook met een knipperlicht.",
  },

  controleer: {
    kop: "Controleer zelf",
    lijst: [
      "Tijdelijke vliegverboden (NOTAM's) en evenementen",
      "Lokale regels, mensen en obstakels",
      "Wegen en kabels die niet op de kaart staan",
    ],
  },

  // Plaats zoeken en je locatie
  zoeken: {
    fout: `De app kan de plaatsen niet ophalen. ${TIK}`,
    niets: "Niets gevonden. Zoek op een plaats, wijk of buurt.",
    midden: (plaats) => `Dit is het midden van ${plaats}. ${TIK_PLEK}`,
  },
  locatie: {
    bezig: "Locatie bepalen...",
    browser: `Je browser kan je locatie niet bepalen. ${TIK}`,
    toestemming: "De app heeft geen toestemming voor je locatie. Sta dit toe in je browser of tik op de kaart.",
    mislukt: "De app kan je locatie niet bepalen. Ga naar buiten of tik op de kaart.",
    goed: (m) => `Je locatie is nauwkeurig tot ongeveer ${m} m.`,
    onnauwkeurig: (m) => `Je locatie is onnauwkeurig: tot ongeveer ${m} m. ${TIK_PLEK}`,
  },

  bronnen: {
    datum: (d) => `, ${d}`,
    zones: (uitgegeven, opgehaald) => `, ${uitgegeven} (opgehaald op ${opgehaald})`,
    zonesFout: "De app kan de zones niet ophalen. Open de app opnieuw of gebruik GoDrone.",
  },
};
