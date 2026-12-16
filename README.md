# Dronekaart

Webapp die laat zien of je op een plek in Nederland met je drone mag vliegen (open categorie) en of het weer binnen de limieten van je drone valt.

> Hulpmiddel, geen officiële bron. Doe de laatste controle in [GoDrone](https://map.godrone.nl/). Vul geen persoonsgegevens in.

## Bronnen

**Data**
- **Dronezones**: [zonebestand (ED-318) van het ministerie van IenW](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart), [CC0 1.0 tenzij anders vermeld](https://www.luchtvaartindetoekomst.nl/copyright), voor de kaart en het oordeel
- **Natura 2000**: [RVO via PDOK](https://api.pdok.nl/rvo/natura2000/ogc/v1), [publiek domein](https://creativecommons.org/publicdomain/mark/1.0/deed.nl), vereenvoudigd tot ongeveer 20 m
- **Landsgrens**: [Bestuurlijke Gebieden, Kadaster via PDOK](https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl), vereenvoudigd tot ongeveer 20 m
- **Achtergrondkaart**: [BRT Achtergrondkaart, Kadaster via PDOK](https://www.pdok.nl/introductie/-/article/basisregistratie-topografie-achtergrondkaarten-brt-a-), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl)
- **Zoeken op plaats**: [PDOK Locatieserver](https://api.pdok.nl/bzk/locatieserver/search/v3_1/ui/), alleen plaatsnamen
- **Weer**: [Open-Meteo](https://open-meteo.com/en/docs/knmi-api) met het KNMI-model, [CC BY 4.0, gratis voor niet-commercieel gebruik](https://open-meteo.com/en/terms)
- **Kp-index**: [NOAA SWPC](https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json), [publiek domein](https://www.weather.gov/disclaimer)
- **Dronelimieten**: de specificatiepagina's van DJI, bijvoorbeeld [Mini 4 Pro](https://www.dji.com/mini-4-pro/specs) en [Mavic Mini](https://www.dji.com/support/product/mavic-mini)

**Regels**
- **Open categorie**: [Government.nl, Where can I fly a drone?](https://www.government.nl/faq/aviation/where-can-i-fly-a-drone) (Engelstalige pagina van de Rijksoverheid)
- **Drones onder 250 gram**: [Rijksoverheid](https://www.rijksoverheid.nl/vraag-en-antwoord/drone/vliegen-drone-lichter-250-gram)
- **Daglichtperiode, definitie**: [Besluit luchtverkeer 2014, artikel 1](https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=1), versie geldend vanaf 1 juli 2024, voor de begin- en eindtijd in `public/daglicht.js`
- **Verbod buiten de daglichtperiode**: [Besluit luchtverkeer 2014, artikel 18, eerste lid](https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=18), versie geldend vanaf 1 juli 2024, voor het oordeel 'niet vliegen' in het donker
- **Daglichtregel voor drones**: [uitleg van de ILT](https://english.ilent.nl/topics/aviation/drones-and-model-aircraft/drones-eu-residents), CC0 1.0, gelezen in december 2026, voor de toepassing van artikel 18 op de open categorie
- **Stand van de zon**: [NOAA Solar Calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html), publiek domein, formules voor zonsopgang en zonsondergang in `public/daglicht.js`

**Software**
- **Kaartbibliotheek**: [Leaflet 1.9.4](https://leafletjs.com/), [BSD 2-Clause](public/vendor/leaflet/LICENSE)

De grenzen voor 'Let op' (70% van de windlimiet, minder dan 5 km zicht) zijn eigen keuzes en komen niet uit een bron.

Niet op de kaart: NOTAM's, evenementen, spoorlijnen, hoogspanningslijnen en wegen vanaf 80 km/u.

## Privacy
Geen account, cookies of statistieken. Locaties gaan niet naar deze server. De weerdienst krijgt een punt dat op ongeveer een kilometer is afgerond; de kaartdienst ziet welk kaartdeel je bekijkt.

## Draaien
`docker compose up -d` met [compose.yaml](compose.yaml), achter een reverse proxy met https (nodig voor de locatie). De container ververst de zones elke dag zelf.

Elke push naar `main` bouwt een nieuw image op `ghcr.io`.

## Ontwikkelen
`npm start` start de app, `npm test` draait de controles en `npm run zones` ververst de zones in het image. Drones staan in `public/drones.js`, de beoordelingsregels in `public/regels.js`.
