// Meetkunde voor de app en de ophaalscripts. Punten zijn [lengte, breedte] in graden, afstanden zijn in meters.
const RAD = Math.PI / 180;
// Meters per graad lengte en breedte op een bepaalde breedte.
const schaal = (lat) => [111320 * Math.cos(lat * RAD), 111320];

function inRing(x, y, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0])
      c = !c;
  return c;
}
// Een vlak is een buitenrand met daarna eventuele gaten.
const inVlak = (x, y, v) => inRing(x, y, v[0]) && !v.slice(1).some((gat) => inRing(x, y, gat));

// Tussen twee punten, over de bol.
function afstand(x, y, a, b) {
  const h =
    Math.sin(((y - b) * RAD) / 2) ** 2 + Math.cos(y * RAD) * Math.cos(b * RAD) * Math.sin(((x - a) * RAD) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
// Van (px, py) tot het lijnstuk van (ax, ay) naar (bx, by); alles in meters.
function totStuk(px, py, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
}
// Van een punt tot een lijn of rand.
function totLijn(x, y, lijn) {
  const [kx, ky] = schaal(y);
  let min = Infinity;
  for (let i = 1; i < lijn.length; i++)
    min = Math.min(
      min,
      totStuk(0, 0, (lijn[i - 1][0] - x) * kx, (lijn[i - 1][1] - y) * ky, (lijn[i][0] - x) * kx, (lijn[i][1] - y) * ky),
    );
  return min;
}
export { schaal, inVlak, afstand, totStuk, totLijn };
