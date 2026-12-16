// Overgenomen van de specificatiepagina's op dji.com (december 2026). Wind in m/s, temperatuur in °C.
window.DRONES = [
  // Van voor de C-labels. Lichter dan 250 g, dus toch subcategorie A1.
  { id: "mavic-mini", naam: "DJI Mavic Mini", klasse: "geen", gewicht: "249 g", wind: 8, tmin: 0, tmax: 40 },
  { id: "neo", naam: "DJI Neo", klasse: "C0", gewicht: "135 g", wind: 8, tmin: -10, tmax: 40 },
  { id: "flip", naam: "DJI Flip", klasse: "C0", gewicht: "< 249 g", wind: 10.7, tmin: -10, tmax: 40 },
  { id: "mini-2-se", naam: "DJI Mini 2 SE", klasse: "C0", gewicht: "246 g", wind: 10.7, tmin: 0, tmax: 40 },
  { id: "mini-3", naam: "DJI Mini 3", klasse: "C0", gewicht: "248 g", wind: 10.7, tmin: -10, tmax: 40 },
  { id: "mini-4-pro", naam: "DJI Mini 4 Pro", klasse: "C0", gewicht: "< 249 g", wind: 10.7, tmin: -10, tmax: 40 },
  { id: "mini-5-pro", naam: "DJI Mini 5 Pro", klasse: "C0/C1", gewicht: "249,9 g", wind: 12, tmin: -10, tmax: 40 },
  { id: "air-3", naam: "DJI Air 3", klasse: "C1", gewicht: "720 g", wind: 12, tmin: -10, tmax: 40 },
  { id: "air-3s", naam: "DJI Air 3S", klasse: "C1", gewicht: "724 g", wind: 12, tmin: -10, tmax: 40 },
  { id: "avata-2", naam: "DJI Avata 2", klasse: "C1", gewicht: "377 g", wind: 10.7, tmin: -10, tmax: 40 },
  { id: "mavic-3-pro", naam: "DJI Mavic 3 Pro", klasse: "C2", gewicht: "958 g", wind: 12, tmin: -10, tmax: 40 },
  { id: "mavic-4-pro", naam: "DJI Mavic 4 Pro", klasse: "C2", gewicht: "1063 g", wind: 12, tmin: -10, tmax: 40 },
];
