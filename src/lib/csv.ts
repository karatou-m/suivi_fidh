type Cellule = string | number | boolean | null;

function cellule(valeur: Cellule): string {
  if (valeur === null) return "";
  if (typeof valeur === "boolean") return valeur ? "oui" : "non";
  if (typeof valeur === "number") return String(valeur);
  // Un texte libre commençant ainsi serait exécuté comme formule par Excel.
  const texte = /^[=+\-@\t\r]/.test(valeur) ? `'${valeur}` : valeur;
  return /[";\r\n]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte;
}

/** CSV lisible directement par Excel en français : point-virgule et marque UTF-8. */
export function versCsv(entetes: string[], lignes: Cellule[][]): string {
  return "\uFEFF" + [entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n") + "\r\n";
}
