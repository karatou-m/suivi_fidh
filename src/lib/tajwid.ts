import { sourate } from "./sourates";

/**
 * Familles de couleurs, dans l'ordre des codes de `src/data/tajwid/`.
 * Elles suivent la légende du Mushaf de Tajwid de Dar al-Maarifa (Damas) ;
 * les teintes sont foncées pour rester lisibles à l'écran. Les mêmes valeurs
 * figurent dans `globals.css` (`::highlight`).
 */
export const TAJWID = [
  { id: "ghunnah", nom: "Ghunnah", detail: "noun et mim doublés, ikhfa, iqlab, idgham avec ghunnah (2 temps)", couleur: "#1f7a3f" },
  { id: "qalqalah", nom: "Qalqalah", detail: "rebond de la lettre", couleur: "#0b7cc0" },
  { id: "madd-2", nom: "Madd de 2 temps", detail: "petit alif, petit waw ou petit ya ; la lettre qui le porte est colorée avec lui", couleur: "#8a7300" },
  { id: "madd-permis", nom: "Madd de 2, 4 ou 6 temps", detail: "en s’arrêtant à la fin du verset", couleur: "#dc5a00" },
  { id: "madd-obligatoire", nom: "Madd de 4 ou 5 temps", detail: "devant une hamza", couleur: "#d4002f" },
  { id: "madd-necessaire", nom: "Madd de 6 temps", detail: "toujours 6 temps", couleur: "#6e0b3f" },
  { id: "muette", nom: "Non prononcé", detail: "lettre muette ou assimilée à la suivante (idgham)", couleur: "#7c7a7b" },
] as const;

/** Par verset : début, fin (exclue), code de famille, puis le passage suivant. */
export type Reperes = number[];

/** Positions colorées dans le texte vérifié ; le texte lui-même n'est pas ici. */
export async function reperesTajwid(id: number): Promise<Reperes[]> {
  return (await import(`@/data/tajwid/${sourate(id).id}.json`)).default;
}
