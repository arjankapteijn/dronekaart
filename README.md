# Dronekaart

Webapp die laat zien of je op een plek in Nederland met je drone mag vliegen (open categorie) en of het weer binnen de limieten van je drone valt.

> Hulpmiddel, geen officiële bron. Doe de laatste controle in [GoDrone](https://map.godrone.nl/). Vul geen persoonsgegevens in.

## Bronnen
- Dronezones: ministerie van IenW, via luchtvaartindetoekomst.nl
- Natura 2000, landsgrens en achtergrondkaart: RVO en Kadaster via PDOK
- Wegen vanaf 80 km/u: Wegkenmerkendatabase van Rijkswaterstaat (publiek domein)
- Spoor, hoogspanning, autosnelwegen en autowegen onder 80 km/u: © OpenStreetMap-bijdragers. `public/data/infra.js` valt daarom onder de [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)
- Weer: Open-Meteo met KNMI-model (CC BY 4.0, niet-commercieel gebruik). Kp-index: NOAA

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
Geen account, cookies of statistieken. Locaties gaan niet naar deze server. De weerdienst krijgt een punt dat op ongeveer een kilometer is afgerond; de kaartdienst ziet welk kaartdeel je bekijkt.

## Draaien
`docker compose up -d` met [compose.yaml](compose.yaml), achter een reverse proxy met https (nodig voor de locatie). De container ververst de zones elke dag zelf.

Elke push naar `main` bouwt een nieuw image op `ghcr.io`.

## Ontwikkelen
`npm start` start de app, `npm test` draait de controles en `npm run zones` ververst de zones in het image. `npm run infra` ververst wegen, spoor en hoogspanning (download van ruim 300 MB, niet in de dagelijkse verversing; doe dit een paar keer per jaar). Drones staan in `public/drones.js`, de beoordelingsregels in `public/regels.js`.
