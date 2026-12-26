import donnees from "@/data/sourates.json";
import type { Passage } from "./types";

export type Sourate = {
  id: number;
  nomArabe: string;
  nom: string;
  sens: string;
  versets: number;
  revelation: string;
};

export const SOURATES: Sourate[] = donnees;
export const TOTAL_VERSETS = SOURATES.reduce((n, s) => n + s.versets, 0);

export function sourate(id: number): Sourate {
  const s = SOURATES[id - 1];
  if (!s) throw new Error(`Sourate inconnue : ${id}`);
  return s;
}

export function libelleVersets(p: Passage): string {
  if (p.verse_start === p.verse_end) return `verset ${p.verse_start}`;
  if (p.verse_start === 1 && p.verse_end === sourate(p.surah_id).versets)
    return `en entier (${p.verse_end}\u00a0versets)`;
  return `versets ${p.verse_start} à ${p.verse_end}`;
}

/** Texte vérifié de la sourate, un élément par verset. Jamais modifié à l'affichage. */
export async function texteSourate(id: number): Promise<string[]> {
  return (await import(`@/data/quran/${sourate(id).id}.json`)).default;
}
