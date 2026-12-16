// Haalt JSON op en geeft een fout als dat niet lukt.
export async function json(url, opties) {
  const antwoord = await fetch(url, opties);
  if (!antwoord.ok) throw new Error(`${antwoord.status} bij ${url}`);
  return antwoord.json();
}
