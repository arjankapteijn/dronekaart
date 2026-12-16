# Dronekaart

Webapp die laat zien of je op een plek in Nederland met je drone mag vliegen (open categorie) en of het weer binnen de limieten van je drone valt.

> Hulpmiddel, geen officiële bron. Doe de laatste controle in [GoDrone](https://map.godrone.nl/). Vul geen persoonsgegevens in.

## Bronnen
- Dronezones: ministerie van IenW, via luchtvaartindetoekomst.nl
- Natura 2000, landsgrens en achtergrondkaart: RVO en Kadaster via PDOK
- Weer: Open-Meteo met KNMI-model (CC BY 4.0, niet-commercieel gebruik). Kp-index: NOAA

Niet op de kaart: NOTAM's, evenementen, spoorlijnen, hoogspanningslijnen en wegen vanaf 80 km/u.

## Privacy
Geen account, cookies of statistieken. Locaties gaan niet naar deze server. De weerdienst krijgt een punt dat op ongeveer een kilometer is afgerond; de kaartdienst ziet welk kaartdeel je bekijkt.

## Draaien
`docker compose up -d` met [compose.yaml](compose.yaml), achter een reverse proxy met https (nodig voor de locatie). De container ververst de zones elke dag zelf. Een bestand dat niet klopt of nog niet geldt, neemt hij niet over: dan blijven de vorige zones staan, en na drie dagen waarschuwt de app.

Elke push naar `main` bouwt een nieuw image op `ghcr.io`, als de tests slagen.

## Ontwikkelen
`npm start` start de app, `npm test` draait de controles en `npm run zones` ververst de zones in het image. Weigert dat omdat er echt veel minder gebieden zijn, controleer dat dan bij de bron en gebruik `npm run zones -- --minder-mag`. Drones staan in `public/drones.js`, de beoordelingsregels in `public/regels.js`.

## Testen
- `npm test`: regels, zonedata, server en ophaalscript. Heeft geen installatie of internet nodig.
- `npm ci` en daarna `npm run test:browser`: de app in Chrome, met nepantwoorden voor weer, Kp-index en plaatszoeker. Chrome moet geïnstalleerd zijn.
- `npm run test:bron`: controleert of de echte bronnen nog de verwachte vorm hebben. Draait elke maandag op GitHub en houdt publiceren niet tegen.

Faalt een van de eerste twee, dan komt er geen nieuw image. De tests gebruiken poort 8206 en alleen openbare plekken; zet er geen persoonsgegevens in.

De browsertests gebruiken [Playwright](https://playwright.dev/) (Apache-2.0), alleen bij het ontwikkelen; het zit niet in het image. De andere tests gebruiken de testfunctie van [Node.js](https://nodejs.org/api/test.html) (MIT).

De bestanden in `test/voorbeeld/` zijn sterk ingekorte en aangepaste voorbeelden, met de opbouw en enkele waarden van de [pagina van het ministerie van IenW](https://www.luchtvaartindetoekomst.nl/onderwerpen/o/onbemande-luchtvaart) en het zonebestand dat daar staat. Gebruik ze niet als zonedata. De antwoorden voor weer, Kp-index, plaatszoeker, natuur en landsgrens zijn verzonnen.
