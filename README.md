# Dronekaart

Webapp die laat zien of je op een plek in Nederland met je drone mag vliegen (open categorie) en of het weer binnen de limieten van je drone valt.

> Hulpmiddel, geen officiële bron. Doe de laatste controle in [GoDrone](https://map.godrone.nl/). Vul geen persoonsgegevens in.

## Bronnen
- Dronezones: ministerie van IenW, via luchtvaartindetoekomst.nl
- Natura 2000, landsgrens en achtergrondkaart: RVO en Kadaster via PDOK
- **Daglichtperiode, definitie**: [Besluit luchtverkeer 2014, artikel 1](https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=1), versie geldend vanaf 1 juli 2024, voor de begin- en eindtijd in `public/daglicht.js`
- **Verbod buiten de daglichtperiode**: [Besluit luchtverkeer 2014, artikel 18, eerste lid](https://wetten.overheid.nl/jci1.3:c:BWBR0035899&artikel=18), versie geldend vanaf 1 juli 2024, voor het oordeel 'niet vliegen' in het donker
- **Daglichtregel voor drones**: [uitleg van de ILT](https://english.ilent.nl/topics/aviation/drones-and-model-aircraft/drones-eu-residents), CC0 1.0, gelezen in december 2026, voor de toepassing van artikel 18 op de open categorie
- **Stand van de zon**: [NOAA Solar Calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html), publiek domein, formules voor zonsopgang en zonsondergang in `public/daglicht.js`
- Weer: Open-Meteo met KNMI-model (CC BY 4.0, niet-commercieel gebruik). Kp-index: NOAA

Niet op de kaart: NOTAM's, evenementen, spoorlijnen, hoogspanningslijnen en wegen vanaf 80 km/u.

## Privacy
Geen account, cookies of statistieken. Locaties gaan niet naar deze server. De weerdienst krijgt een punt dat op ongeveer een kilometer is afgerond; de kaartdienst ziet welk kaartdeel je bekijkt.

## Draaien
`docker compose up -d` met [compose.yaml](compose.yaml), achter een reverse proxy met https (nodig voor de locatie). De container ververst de zones elke dag zelf.

Elke push naar `main` bouwt een nieuw image op `ghcr.io`.

## Ontwikkelen
`npm start` start de app, `npm test` draait de controles en `npm run zones` ververst de zones in het image. Drones staan in `public/drones.js`, de beoordelingsregels in `public/regels.js`.
