# Dronekaart

Deze webapp laat zien of je op een plek in Nederland met je drone mag vliegen. De app controleert ook het weer en het daglicht. De app is voor de open categorie.

**Open de app:** [drone.arjankapteijn.nl](https://drone.arjankapteijn.nl/)

![Dronekaart op het Domplein in Utrecht: links het oordeel, rechts de kaart met zones, spoor, wegen en hoogspanning](docs/scherm.jpg)

> **Let op:** de app is een hulpmiddel en geen officiële bron. Controleer elke plek ook in [GoDrone](https://map.godrone.nl/).

**Inhoud:** [Oordeel](#oordeel) · [Installeren](#installeren) · [Ontwikkelen](#ontwikkelen) · [Gegevens verversen](#gegevens-verversen) · [Privacy](#privacy) · [Bronnen](#bronnen)

## Oordeel

De app geeft één oordeel per plek. Het strengste onderdeel bepaalt het oordeel.

| Oordeel | Betekenis |
|---|---|
| Geen beperking gevonden | De app vond geen verbod. Het weer past bij je drone. |
| Let op | Controleer dit zelf voordat je vliegt. |
| Niet vliegen | Het is verboden, of het weer is te slecht voor je drone. |

Ontbreken er gegevens? Dan is het oordeel minstens 'Let op'.

### Afstanden

De app gebruikt deze wettelijke afstanden. Meet ze horizontaal.

| Object | A1 en A2 | A3 |
|---|---|---|
| Autosnelweg, autoweg of weg vanaf 80 km/u | 50 m | 150 m |
| Spoorlijn, ook in een tunnel | 25 m | 150 m |
| Hoogspanning vanaf 110 kV: lijn, kabel of station | 150 m | 150 m |

### Luchthavens

- In zone 1, 2A en 2B is vliegen verboden.
- In zone 3 mag je vliegen tot 120 m. Verlies je de controle over je drone? Bel dan direct de politie.

Een andere zone op dezelfde plek kan vliegen toch verbieden.

### Eigen keuzes

Deze grenzen komen niet uit een wet of bron:

- De app telt 6 tot 25 m op bij de afstanden hierboven. Zo is er ruimte voor fouten in de kaart.
- Een tramlijn geeft 'Let op'. De wet zegt niet of een tramlijn een spoorlijn is.
- Een ondergrondse hoogspanningskabel geeft 'Let op'. De wet noemt geen uitzondering, maar de [uitleg van TenneT](https://tennet-drupal.s3.eu-central-1.amazonaws.com/default/2024-06/E060%20-%20Dronevluchten%20Hoogspanningsverbindingen_DEF%2006%202024.pdf) gaat alleen over bovengrondse lijnen.
- Wind geeft 'Let op' vanaf 70% van de limiet van je drone.
- Zicht geeft 'Let op' onder 5 km.

### Wat niet op de kaart staat

- NOTAM's (tijdelijke vliegverboden). Er is geen open bron voor NOTAM's. LVNL deelt ze niet met andere apps (navraag december 2026). Controleer ze daarom in GoDrone. De app zegt dat onder elk oordeel.
- Evenementen
- Bebouwing (belangrijk in A3)
- Een deel van de hoogspanningskabels in de grond
- Wegen zonder bekende snelheid

## Installeren

Je hebt Docker nodig, en een reverse proxy met https. Zonder https werkt 'Mijn locatie' niet.

1. Download [compose.yaml](compose.yaml).
2. Start de container:
   ```bash
   docker compose up -d
   ```
3. Stuur je reverse proxy naar poort 8091.

De container ververst de zones elke dag. Hij kiest het nieuwste geldige bestand van twee sites. Lukt dat niet, dan blijven de vorige zones staan. Na drie dagen geeft de app 'Let op'.

## Ontwikkelen

Je hebt Node.js 24 nodig. De app heeft geen bouwstap.

| Opdracht | Wat de opdracht doet |
|---|---|
| `npm start` | Start de app op poort 8080. |
| `npm run lint` | Controleert de code met ESLint en Prettier. Voer eerst `npm ci` uit. |
| `npm run format` | Maakt de code netjes op. |
| `npm test` | Test de regels, de server en de scripts. |
| `npm run test:browser` | Test de app in Chrome. Voer eerst `npm ci` uit. |
| `npm run test:bron` | Test of de echte bronnen nog kloppen. Voer eerst `npm ci` uit. |

| Bestand | Inhoud |
|---|---|
| `public/app.js` | Start de app en houdt de stand bij |
| `public/teksten.js` | Teksten van de app |
| `public/plek.js` | Alles wat op één plek geldt |
| `public/regels.js` | Regels voor zones en weer |
| `public/infrastructuur.js` | Afstanden tot wegen, spoor en hoogspanning |
| `public/daglicht.js` | Begin en einde van het daglicht |
| `public/drones.js` | Drones en hun limieten |
| `public/weer.js` | Weer ophalen |
| `public/kaart.js`, `oordeel.js` | Kaart, oordeel en uitleg tekenen |
| `public/instellingen.js`, `zoekveld.js`, `locatie.js` | Bediening |
| `public/scherm.js` | Hulpjes voor het scherm |
| `public/data/` | Gegevens |
| `server/server.js` | Webserver |
| `scripts/` | Scripts die gegevens ophalen |

### Nieuwe versie

Een wijziging op `main` start de tests. Slagen de tests, dan maakt GitHub een nieuw image. Een wijziging in alleen de README maakt geen nieuw image.

GitHub test de echte bronnen elke maandag. Een fout daarin houdt een nieuwe versie niet tegen.

### Opslag in de browser

De browser bewaart de app. De app opent daarom snel en werkt ook zonder internet. De zones komen eerst van de server. Geeft de server na 4 seconden geen antwoord? Dan gebruikt de app de bewaarde zones.

De server maakt bij de start het bestand `versie.js`, met een kenmerk van alle bestanden. Verandert dat kenmerk, dan haalt de browser de nieuwe versie op. Heb je al een plek gekozen? Dan zie je de nieuwe versie als je de app opnieuw opent.

Een nieuwe module in `public/`? Zet die ook bij `modulepreload` in `public/index.html`. Een test controleert dit.

### Vaste woorden

De app gebruikt de woorden van [Veilig drone vliegen](https://www.veiligdronevliegen.nl/) en van de wet. Gebruik voor één begrip steeds hetzelfde woord. Schrijf korte zinnen met één opdracht per zin.

De teksten staan in `public/teksten.js`. De vaste tekst van de pagina staat in `public/index.html`. Een test zoekt in de app naar de woorden onder 'Niet'.

| Gebruik | Niet |
|---|---|
| plek | punt, vlieglocatie |
| zone | dronezone, vliegzone |
| beperking | belemmering |
| luchthaven | vliegveld |
| autosnelweg | snelweg |
| C0-label | klasse C0 |
| A2-vaardigheidsbewijs | A2-certificaat |
| in het donker | 's nachts |
| controleer | check, kijk na |

### Testgegevens

De tests gebruiken alleen openbare plekken. De bestanden in `test/voorbeeld/` zijn ingekort en aangepast. Gebruik ze niet als zones.

## Gegevens verversen

De zones verversen vanzelf. Ververs de andere gegevens met de hand:

| Opdracht | Gegevens | Wanneer | Download |
|---|---|---|---|
| `npm run infra` | Wegen, spoor en hoogspanning | Een paar keer per jaar | 300 MB |
| `npm run plaatsen` | Plaatsen voor het zoekveld | Eén keer per jaar | 150 MB |
| `npm run zones` | Reservekopie van zones en natuur | Als je dat wilt | Klein |

Werk daarna de datum bij in [Bronnen](#bronnen).

Een script weigert gegevens die niet kloppen. De vorige gegevens blijven dan staan.

Weigert een script omdat er veel minder gegevens zijn?

1. Controleer de bron.
2. Klopt de bron? Voer het script uit met `-- --minder-mag`. Voorbeeld: `npm run infra -- --minder-mag`.

## Privacy

- De app heeft geen account, geen cookies en geen statistieken.
- Je locatie gaat niet naar de server van deze app. De app bewaart je locatie niet.
- Je instellingen en je zoektekst blijven in je browser.

Je browser vraagt ook gegevens op bij drie andere diensten. Deze site en deze diensten zien je IP-adres.

| Dienst | Waarvoor | Wat de dienst ziet |
|---|---|---|
| Open-Meteo | Weer | Je plek, afgerond op ongeveer 1 km |
| PDOK | Kaart | Het deel van de kaart dat je bekijkt |
| NOAA | Zonnestorm | Geen locatie |

Klik je op de link naar GoDrone? Dan krijgt GoDrone je plek, zodat de kaart daar opent.

## Bronnen

### Gegevens

| Gegevens | Bron | Licentie | Datum |
|---|---|---|---|
| Geografische zones | Ministerie van IenW: [Veilig drone vliegen](https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/waar-kan-ik-vliegen) en [Luchtvaart in de toekomst](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart) | CC0 1.0 ([1](https://www.veiligdronevliegen.nl/service/copyright), [2](https://www.luchtvaartindetoekomst.nl/service/copyright)) | Elke dag |
| Natura 2000 | [RVO via PDOK](https://api.pdok.nl/rvo/natura2000/ogc/v1) | [Publiek domein](https://creativecommons.org/publicdomain/mark/1.0/deed.nl) | Elke dag |
| Landsgrens | [Kadaster via PDOK](https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1) | [CC BY 4.0][ccby] | Elke dag |
| Wegen vanaf 80 km/u | [Rijkswaterstaat](https://data.overheid.nl/dataset/58496-wegkenmerkendatabase-wkd---geopackage-bestanden) | [Publiek domein](https://creativecommons.org/publicdomain/mark/1.0/deed.nl) | 1 december 2026 |
| Spoor, metro, tram, hoogspanning en overige autowegen | © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright) | [ODbL 1.0][odbl] | 16 december 2026 |
| Plaatsen, wijken en buurten | Kadaster via PDOK: [TOP10NL](https://api.pdok.nl/brt/top10nl/ogc/v1) en [Bestuurlijke Gebieden](https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1) | [CC BY 4.0][ccby] | 16 december 2026 |
| Achtergrondkaart | [Kadaster via PDOK](https://www.pdok.nl/introductie/-/article/basisregistratie-topografie-achtergrondkaarten-brt-a-) | [CC BY 4.0][ccby] | Direct |
| Weer | [Open-Meteo](https://open-meteo.com/en/docs/knmi-api), met KNMI en [ECMWF](https://open-meteo.com/en/docs/ecmwf-api) | [CC BY 4.0, niet-commercieel](https://open-meteo.com/en/terms) | Direct |
| Zonnestorm (Kp-index) | [NOAA](https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json) | [Publiek domein](https://www.weather.gov/disclaimer) | Direct |
| Limieten van drones | DJI, bijvoorbeeld [Mini 4 Pro](https://www.dji.com/mini-4-pro/specs) en [Mavic Mini](https://www.dji.com/support/product/mavic-mini) | – | December 2026 |

De gegevens zijn bewerkt:

- Natuurgebieden en de landsgrens zijn vereenvoudigd tot ongeveer 20 m.
- Wegen zijn vereenvoudigd tot ongeveer 5 m. Spoor en hoogspanning zijn vereenvoudigd tot ongeveer 3 m.
- Elke plaats is één punt in de bebouwing.
- De zones zijn niet vereenvoudigd.

`public/data/infra.json` valt onder de ODbL. Deel je een bewerking van dit bestand? Vermeld dan OpenStreetMap en houd dezelfde licentie aan.

### Regels

| Regel | Bron | Geldig vanaf |
|---|---|---|
| Open categorie | [Government.nl](https://www.government.nl/faq/aviation/where-can-i-fly-a-drone) (Engels) | |
| Subcategorieën A1, A2 en A3 | [Veilig drone vliegen](https://www.veiligdronevliegen.nl/maak-je-drone-vliegklaar/in-welke-categorie-vlieg-jij) | |
| Drones onder 250 g | [Rijksoverheid](https://www.rijksoverheid.nl/vraag-en-antwoord/drone/vliegen-drone-lichter-250-gram) | |
| Zones bij burgerluchthavens | [Staatscourant 2026, 33389](https://zoek.officielebekendmakingen.nl/stcrt-2026-33389.html), artikel 3a, en [uitleg van IenW](https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/vliegen-rondom-een-luchthaven) | 26 november 2026 |
| Begin en einde van het daglicht | [Besluit luchtverkeer 2014, artikel 1](https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=1) | 1 juli 2024 |
| Verbod in het donker | [Besluit luchtverkeer 2014, artikel 18](https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=18), en [uitleg van de ILT](https://english.ilent.nl/topics/aviation/drones-and-model-aircraft/drones-eu-residents) (Engels, CC0 1.0) | 1 juli 2024 |
| Afstand tot bebouwing in A3 | [Verordening (EU) 2019/947](https://eur-lex.europa.eu/eli/reg_impl/2019/947/oj), UAS.OPEN.040, © Europese Unie | |
| Afstand tot wegen en spoor | [Regeling onbemande luchtvaartuigen, artikel 6](https://wetten.overheid.nl/jci1.3:c:BWBR0044598&artikel=6) | 26 november 2026 |
| Afstand tot hoogspanning | [Regeling onbemande luchtvaartuigen, artikel 8](https://wetten.overheid.nl/jci1.3:c:BWBR0044598&artikel=8) | 26 november 2026 |
| Hoogspanning begint bij 110 kV | [Energiewet, artikel 1.1](https://wetten.overheid.nl/jci1.3:c:BWBR0050714&artikel=1.1) | 1 juli 2026 |

Op Nederlandse wetten rust geen auteursrecht (Auteurswet, artikel 11).

### Software

| Onderdeel | Gebruik | Licentie |
|---|---|---|
| [Leaflet 1.9.4](https://leafletjs.com/) | Kaart | [BSD 2-Clause](public/vendor/leaflet/LICENSE) |
| [NOAA Solar Calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html) | Formules voor de zon | Publiek domein |
| [Node.js](https://nodejs.org/) | Server en tests | MIT |
| [Playwright](https://playwright.dev/) | Tests in Chrome, niet in het image | Apache-2.0 |

[ccby]: https://creativecommons.org/licenses/by/4.0/deed.nl
[odbl]: https://opendatacommons.org/licenses/odbl/1-0/
