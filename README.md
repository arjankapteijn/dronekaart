# Dronekaart

Webapp die laat zien of je op een plek in Nederland met je drone mag vliegen (open categorie) en of het weer binnen de limieten van je drone valt.

> Hulpmiddel, geen officiële bron. Doe de laatste controle in [GoDrone](https://map.godrone.nl/). Vul geen persoonsgegevens in.

## Bronnen
- Dronezones: ministerie van IenW, via luchtvaartindetoekomst.nl
- Natura 2000, landsgrens en achtergrondkaart: RVO en Kadaster via PDOK
- Daglichtperiode: [Besluit luchtverkeer 2014](https://wetten.overheid.nl/BWBR0035899), artikel 1 en 18. De app rekent de tijden zelf uit in `public/daglicht.js`
- Weer: Open-Meteo met KNMI-model (CC BY 4.0, niet-commercieel gebruik). Kp-index: NOAA

Niet op de kaart: NOTAM's, evenementen, spoorlijnen, hoogspanningslijnen en wegen vanaf 80 km/u.

## Privacy
Geen account, cookies of statistieken. Locaties gaan niet naar deze server. De weerdienst krijgt een punt dat op ongeveer een kilometer is afgerond; de kaartdienst ziet welk kaartdeel je bekijkt.

## Draaien
`docker compose up -d` met [compose.yaml](compose.yaml), achter een reverse proxy met https (nodig voor de locatie). De container ververst de zones elke dag zelf.

Elke push naar `main` bouwt een nieuw image op `ghcr.io`.

## Ontwikkelen
`npm start` start de app, `npm test` draait de controles en `npm run zones` ververst de zones in het image. Drones staan in `public/drones.js`, de beoordelingsregels in `public/regels.js`.
