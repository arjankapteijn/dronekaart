# Dronekaart

Webapp die laat zien of je op een plek in Nederland met je drone mag vliegen (open categorie) en of het weer binnen de limieten van je drone valt.

> Hulpmiddel, geen officiële bron. Doe de laatste controle in [GoDrone](https://map.godrone.nl/).

## Bronnen

**Data**
- **Dronezones**: zonebestand (ED-318) van het ministerie van IenW, voor de kaart en het oordeel. Het staat op twee sites; de app neemt het laatst uitgegeven geldige bestand. In december 2026 was dat versie 3.8, uitgegeven op 19 november 2026.
  - [Veilig drone vliegen](https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/waar-kan-ik-vliegen), [CC0 1.0 volgens de website](https://www.veiligdronevliegen.nl/service/copyright)
  - [Luchtvaart in de toekomst](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart), [CC0 1.0 volgens de website](https://www.luchtvaartindetoekomst.nl/service/copyright), tenzij anders vermeld
- **Natura 2000**: [RVO via PDOK](https://api.pdok.nl/rvo/natura2000/ogc/v1), [publiek domein](https://creativecommons.org/publicdomain/mark/1.0/deed.nl), vereenvoudigd tot ongeveer 20 m
- **Landsgrens**: [Bestuurlijke Gebieden, Kadaster via PDOK](https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl), vereenvoudigd tot ongeveer 20 m
- **Wegen vanaf 80 km/u**: [Wegkenmerkendatabase, maximumsnelheden, van Rijkswaterstaat](https://data.overheid.nl/dataset/58496-wegkenmerkendatabase-wkd---geopackage-bestanden), [publiek domein](https://creativecommons.org/publicdomain/mark/1.0/deed.nl), peildatum 1 december 2026, voor de kaart en de afstand tot wegen, vereenvoudigd tot ongeveer 5 m
- **Spoor, metro en tram**: [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap-bijdragers, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), opgehaald op 16 december 2026, voor de kaart en de afstand tot spoorlijnen, vereenvoudigd tot ongeveer 3 m
- **Hoogspanning vanaf 110 kV** (lijnen, kabels en stations): [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap-bijdragers, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), opgehaald op 16 december 2026, voor de kaart en de afstand tot het hoogspanningsnet, vereenvoudigd tot ongeveer 3 m
- **Autosnelwegen en autowegen onder 80 km/u**: [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap-bijdragers, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), opgehaald op 16 december 2026, als aanvulling op de wegen van Rijkswaterstaat
- **Achtergrondkaart**: [BRT Achtergrondkaart, Kadaster via PDOK](https://www.pdok.nl/introductie/-/article/basisregistratie-topografie-achtergrondkaarten-brt-a-), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl)
- **Zoeken op plaats, wijk of buurt**: [TOP10NL](https://api.pdok.nl/brt/top10nl/ogc/v1) en [Bestuurlijke Gebieden](https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1), Kadaster via PDOK, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl), opgehaald op 16 december 2026, bewerkt tot één punt in de bebouwing per plaats
- **Weer**: [Open-Meteo](https://open-meteo.com/en/docs/knmi-api) met het KNMI-model (`knmi_seamless`); de regenkans daarin komt van [ECMWF](https://open-meteo.com/en/docs/ecmwf-api), [CC BY 4.0, gratis voor niet-commercieel gebruik](https://open-meteo.com/en/terms)
- **Kp-index**: [NOAA SWPC](https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json), [publiek domein](https://www.weather.gov/disclaimer)
- **Dronelimieten**: de specificatiepagina's van DJI, bijvoorbeeld [Mini 4 Pro](https://www.dji.com/mini-4-pro/specs) en [Mavic Mini](https://www.dji.com/support/product/mavic-mini)

**Regels**
- **Open categorie**: [Government.nl, Where can I fly a drone?](https://www.government.nl/faq/aviation/where-can-i-fly-a-drone) (Engelstalige pagina van de Rijksoverheid)
- **Drones onder 250 gram**: [Rijksoverheid](https://www.rijksoverheid.nl/vraag-en-antwoord/drone/vliegen-drone-lichter-250-gram)
- **Zones rond burgerluchthavens**: [uitleg van het ministerie van IenW](https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/vliegen-rondom-een-luchthaven) en [Staatscourant 2026, 33389](https://zoek.officielebekendmakingen.nl/stcrt-2026-33389.html) (artikel 3a), geldend vanaf 26 november 2026. In zone 1, 2A en 2B is de open categorie verboden. In zone 3 mag je tot 120 m vliegen; raak je de controle over je drone kwijt, bel dan direct de politie. Een andere zone op dezelfde plek kan het alsnog verbieden.
- **Daglichtperiode, definitie**: [Besluit luchtverkeer 2014, artikel 1](https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=1), versie geldend vanaf 1 juli 2024, voor de begin- en eindtijd in `public/daglicht.js`
- **Verbod buiten de daglichtperiode**: [Besluit luchtverkeer 2014, artikel 18, eerste lid](https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=18), versie geldend vanaf 1 juli 2024, voor het oordeel 'niet vliegen' in het donker
- **Daglichtregel voor drones**: [uitleg van de ILT](https://english.ilent.nl/topics/aviation/drones-and-model-aircraft/drones-eu-residents), CC0 1.0, gelezen in december 2026, voor de toepassing van artikel 18 op de open categorie
- **Afstand tot bebouwing in A3**: [Uitvoeringsverordening (EU) 2019/947, UAS.OPEN.040](https://eur-lex.europa.eu/eli/reg_impl/2019/947/oj), © Europese Unie, hergebruik toegestaan met bronvermelding, voor de melding dat je in A3 minstens 150 m van bebouwing blijft
- **Afstand tot wegen en spoorlijnen**: [Regeling onbemande luchtvaartuigen, artikel 6](https://wetten.overheid.nl/jci1.3:c:BWBR0044598&artikel=6), geen auteursrecht (Auteurswet, artikel 11), versie geldend vanaf 26 november 2026, voor de afstanden in `public/infrastructuur.js`
- **Afstand tot hoogspanning**: [Regeling onbemande luchtvaartuigen, artikel 8](https://wetten.overheid.nl/jci1.3:c:BWBR0044598&artikel=8), geen auteursrecht (Auteurswet, artikel 11), versie geldend vanaf 26 november 2026, voor de afstand van 150 m
- **Wat het hoogspanningsnet is**: [Energiewet, artikel 1.1](https://wetten.overheid.nl/jci1.3:c:BWBR0050714&artikel=1.1), geen auteursrecht (Auteurswet, artikel 11), versie geldend vanaf 1 juli 2026, voor de grens van 110 kV
- **Stand van de zon**: [NOAA Solar Calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html), publiek domein, formules voor zonsopgang en zonsondergang in `public/daglicht.js`

**Software**
- **Kaartbibliotheek**: [Leaflet 1.9.4](https://leafletjs.com/), [BSD 2-Clause](public/vendor/leaflet/LICENSE)

`public/data/infra.json` bevat gegevens van OpenStreetMap en valt daarom onder de ODbL. Verander je de bron of verspreid je een bewerking, houd dan de naamsvermelding en deze licentie aan.

De grenzen voor 'Let op' (70% van de windlimiet, minder dan 5 km zicht) zijn eigen keuzes en komen niet uit een bron. Dat geldt ook voor de marge van 6 tot 25 m boven op de afstand tot wegen, spoor en hoogspanning, en voor 'let op' bij een tramlijn.

Niet op de kaart: NOTAM's, evenementen, een deel van de ondergrondse hoogspanningskabels en wegen waarvan de snelheid niet bekend is.

## Afstand tot wegen, spoor en hoogspanning
Uit de [Regeling onbemande luchtvaartuigen](https://wetten.overheid.nl/BWBR0044598/), artikel 6 en 8 (horizontaal gemeten):

| | A1 en A2 | A3 |
|---|---|---|
| Autosnelweg, autoweg, weg van 80 km/u | 50 m | 150 m |
| Spoorlijn | 25 m | 150 m |
| Hoogspanning vanaf 110 kV, ook stations en kabels | 150 m | 150 m |

De toets staat in `public/infrastructuur.js` en telt een marge op voor de breedte van de weg en de nauwkeurigheid van de kaart. Tunnels tellen mee, want de regeling kent daarvoor geen uitzondering. Een tramlijn geeft 'let op': de regeling zegt niet of dat een spoorlijn is.

## Privacy
Geen account, cookies of statistieken. Je keuze van drone, hoogte en A2-certificaat blijft in je browser. Je locatie en gekozen punt worden niet bewaard en gaan niet naar deze server. Wat je zoekt, blijft in je browser.

Je browser haalt gegevens ook rechtstreeks op bij andere diensten:
- **Open-Meteo** (weer) krijgt een punt dat op ongeveer een kilometer is afgerond.
- **PDOK** (kaart) ziet welk kaartdeel je bekijkt. Na 'Mijn locatie' is dat kaartdeel je omgeving.
- **NOAA** (Kp-index) krijgt geen locatie.

Deze site en deze drie diensten zien je IP-adres.

## Draaien
`docker compose up -d` met [compose.yaml](compose.yaml), achter een reverse proxy met https (nodig voor de locatie). De container ververst de zones elke dag zelf. Valt een van de twee sites uit, dan gebruikt hij de andere. Een bestand dat niet klopt, niet geldt of ouder is dan het huidige, neemt hij niet over. Is er geen bruikbaar bestand, dan blijven de vorige zones staan, en na drie dagen waarschuwt de app.

Elke push naar `main` bouwt een nieuw image op `ghcr.io`, als de tests slagen.

## Ontwikkelen
`npm start` start de app, `npm test` draait de controles en `npm run zones` ververst de zones in het image. `npm run infra` ververst wegen, spoor en hoogspanning (download van ruim 300 MB, niet in de dagelijkse verversing; doe dit een paar keer per jaar en werk dan de peildata hierboven bij). `npm run plaatsen` ververst de lijst voor het zoekveld (download van ongeveer 150 MB; een keer per jaar is genoeg). De scripts weigeren verdachte gegevens en laten dan de vorige goede versie staan. Weigert een script omdat er echt veel minder gebieden of lijnen zijn, controleer dat dan bij de bron en gebruik `npm run zones -- --minder-mag`, `npm run infra -- --minder-mag` of `npm run plaatsen -- --minder-mag`. Wat de scripts delen staat in `bron.mjs`.

De app bestaat uit gewone JavaScript-modules en JSON-bestanden, zonder bouwstap. Drones staan in `public/drones.js`, de beoordelingsregels in `public/regels.js`, de meetkunde in `public/meetkunde.js` en de gegevens in `public/data/`.

## Testen
- `npm test`: regels, zonedata, server en ophaalscript. Heeft geen installatie of internet nodig.
- `npm ci` en daarna `npm run test:browser`: de app in Chrome, met nepantwoorden voor weer, Kp-index en de plaatsenlijst. Chrome moet geïnstalleerd zijn.
- `npm run test:bron`: controleert of de echte bronnen nog de verwachte vorm hebben. Draait elke maandag op GitHub en houdt publiceren niet tegen.

Faalt een van de eerste twee, dan komt er geen nieuw image. De tests gebruiken poort 8206 en alleen openbare plekken.

De browsertests gebruiken [Playwright](https://playwright.dev/) (Apache-2.0), alleen bij het ontwikkelen; het zit niet in het image. De andere tests gebruiken de testfunctie van [Node.js](https://nodejs.org/api/test.html) (MIT).

De bestanden in `test/voorbeeld/` zijn sterk ingekorte en aangepaste voorbeelden, met de opbouw en enkele waarden van een [pagina van het ministerie van IenW](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart) en het zonebestand dat daar staat. Gebruik ze niet als zonedata. De antwoorden voor weer, Kp-index, plaatsen, natuur en landsgrens zijn verzonnen.
