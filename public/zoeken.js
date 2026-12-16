// Zoeken op plaats, dorp, wijk of buurt in data/plaatsen.json. Alles gebeurt in de browser: de zoektekst gaat nergens heen.
const plat = (t) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ'’`.]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Rij in het bestand: [naam, nummer van de gemeente, lengte * 10000, breedte * 10000, 1 = wijk of buurt, andere namen].
// De volgorde is die van belangrijk naar klein en blijft bij gelijke treffers staan.
function lees(data) {
  if (!data?.lijst?.length || !data.gemeenten?.length) throw new Error("Gegevens ontbreken: plaatsen");
  return data.lijst.map(([naam, g, x, y, wijk, anders]) => {
    const [gemeente, provincie] = data.gemeenten[g];
    return {
      naam,
      bij: naam === gemeente ? provincie : gemeente,
      lon: x / 1e4,
      lat: y / 1e4,
      wijk: !!wijk,
      namen: [naam, ...(anders ?? [])].map(plat),
      woorden: plat([naam, ...(anders ?? []), gemeente, provincie].join(" ")).split(" "),
    };
  });
}

// Eerst precies dezelfde naam, dan een naam die zo begint, dan een los woord uit de naam, dan naam en gemeente samen ('centrum lelystad').
function zoek(plaatsen, tekst, max = 5) {
  const q = plat(tekst),
    delen = q.split(" "),
    bak = [[], [], [], []];
  if (!q) return [];
  for (const p of plaatsen) {
    const s = p.namen.includes(q)
      ? 0
      : p.namen.some((n) => n.startsWith(q))
        ? 1
        : p.namen.some((n) => n.includes(" " + q))
          ? 2
          : delen.length > 1 && delen.every((d) => p.woorden.some((w) => w.startsWith(d)))
            ? 3
            : -1;
    if (s >= 0) bak[s].push(p);
  }
  return bak.flat().slice(0, max);
}
export { lees, zoek };
