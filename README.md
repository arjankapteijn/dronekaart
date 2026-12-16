# Dronekaart

Webapp die laat zien of je op een plek in Nederland met je drone mag vliegen (open categorie) en of het weer binnen de limieten van je drone valt.

> Hulpmiddel, geen officiële bron. Doe de laatste controle in [GoDrone](https://map.godrone.nl/). Vul geen persoonsgegevens in.

## Bronnen

**Data**
- **Dronezones**: zonebestand (ED-318) van het ministerie van IenW, voor de kaart en het oordeel. Het staat op twee sites; de app neemt het laatst uitgegeven geldige bestand. In december 2026 was dat versie 3.8, uitgegeven op 19 november 2026.
  - [Veilig drone vliegen](https://www.veiligdronevliegen.nl/voordat-je-gaat-vliegen/waar-kan-ik-vliegen), [CC0 1.0 volgens de website](https://www.veiligdronevliegen.nl/service/copyright)
  - [Luchtvaart in de toekomst](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart), [CC0 1.0 volgens de website](https://www.luchtvaartindetoekomst.nl/service/copyright), tenzij anders vermeld
- **Natura 2000**: [RVO via PDOK](https://api.pdok.nl/rvo/natura2000/ogc/v1), [publiek domein](https://creativecommons.org/publicdomain/mark/1.0/deed.nl), vereenvoudigd tot ongeveer 20 m
- **Landsgrens**: [Bestuurlijke Gebieden, Kadaster via PDOK](https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl), vereenvoudigd tot ongeveer 20 m
- **Achtergrondkaart**: [BRT Achtergrondkaart, Kadaster via PDOK](https://www.pdok.nl/introductie/-/article/basisregistratie-topografie-achtergrondkaarten-brt-a-), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl)
- **Zoeken op plaats**: [PDOK Locatieserver](https://api.pdok.nl/bzk/locatieserver/search/v3_1/ui/), alleen plaatsnamen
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
- **Stand van de zon**: [NOAA Solar Calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html), publiek domein, formules voor zonsopgang en zonsondergang in `public/daglicht.js`

**Software**
- **Kaartbibliotheek**: [Leaflet 1.9.4](https://leafletjs.com/), [BSD 2-Clause](public/vendor/leaflet/LICENSE)

De grenzen voor 'Let op' (70% van de windlimiet, minder dan 5 km zicht) zijn eigen keuzes en komen niet uit een bron.

Niet op de kaart: NOTAM's, evenementen, spoorlijnen, hoogspanningslijnen en wegen vanaf 80 km/u.

## Privacy
Geen account, cookies of statistieken. Je keuze van drone, hoogte en A2-certificaat blijft in je browser. Je locatie en gekozen punt worden niet bewaard en gaan niet naar deze server.

Je browser haalt gegevens ook rechtstreeks op bij andere diensten:
- **Open-Meteo** (weer) krijgt een punt dat op ongeveer een kilometer is afgerond.
- **PDOK** (kaart en zoeken) ziet welk kaartdeel je bekijkt en op welke plaatsnaam je zoekt. Na 'Mijn locatie' is dat kaartdeel je omgeving.
- **NOAA** (Kp-index) krijgt geen locatie.

Deze site en deze drie diensten zien je IP-adres.

## Draaien
`docker compose up -d` met [compose.yaml](compose.yaml), achter een reverse proxy met https (nodig voor de locatie). De container ververst de zones elke dag zelf. Valt een van de twee sites uit, dan gebruikt hij de andere. Een bestand dat niet klopt, niet geldt of ouder is dan het huidige, neemt hij niet over. Is er geen bruikbaar bestand, dan blijven de vorige zones staan, en na drie dagen waarschuwt de app.

Elke push naar `main` bouwt een nieuw image op `ghcr.io`, als de tests slagen.

## Ontwikkelen
`npm start` start de app, `npm test` draait de controles en `npm run zones` ververst de zones in het image. Weigert dat omdat er echt veel minder gebieden zijn, controleer dat dan bij de bron en gebruik `npm run zones -- --minder-mag`. Drones staan in `public/drones.js`, de beoordelingsregels in `public/regels.js`.

## Testen
- `npm test`: regels, zonedata, server en ophaalscript. Heeft geen installatie of internet nodig.
- `npm ci` en daarna `npm run test:browser`: de app in Chrome, met nepantwoorden voor weer, Kp-index en plaatszoeker. Chrome moet geïnstalleerd zijn.
- `npm run test:bron`: controleert of de echte bronnen nog de verwachte vorm hebben. Draait elke maandag op GitHub en houdt publiceren niet tegen.

Faalt een van de eerste twee, dan komt er geen nieuw image. De tests gebruiken poort 8206 en alleen openbare plekken; zet er geen persoonsgegevens in.

De browsertests gebruiken [Playwright](https://playwright.dev/) (Apache-2.0), alleen bij het ontwikkelen; het zit niet in het image. De andere tests gebruiken de testfunctie van [Node.js](https://nodejs.org/api/test.html) (MIT).

De bestanden in `test/voorbeeld/` zijn sterk ingekorte en aangepaste voorbeelden, met de opbouw en enkele waarden van een [pagina van het ministerie van IenW](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart) en het zonebestand dat daar staat. Gebruik ze niet als zonedata. De antwoorden voor weer, Kp-index, plaatszoeker, natuur en landsgrens zijn verzonnen.
