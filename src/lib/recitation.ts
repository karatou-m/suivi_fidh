/**
 * Enregistrements humains de la récitation Hafs, comme le texte affiché.
 * - EveryAyah (https://everyayah.com) : un fichier par verset.
 * - MP3Quran (https://mp3quran.net/ar/api) : un fichier par sourate, et l'heure de
 *   début et de fin de chaque verset, publiée par la même interface.
 */
export const RECITATEURS = [
  { id: "Husary_128kbps", nom: "Mahmoud Khalil Al-Husary" },
  { id: "Husary_Muallim_128kbps", nom: "Al-Husary, version pour apprendre (Muallim)" },
  { id: "Hudhaify_128kbps", nom: "Ali Al-Houdaifi" },
  {
    id: "badr-turki", nom: "Badr bin Mohammed Al-Turki",
    mp3quran: { lecture: 254, dossier: "https://cdn.mp3quran.net/audio/badr-turki/r1" },
  },
  { id: "Minshawy_Murattal_128kbps", nom: "Mohamed Siddiq Al-Minshawi" },
  { id: "Abdul_Basit_Murattal_192kbps", nom: "Abdul Basit Abdus-Samad" },
  { id: "Alafasy_128kbps", nom: "Mishary Rashid Alafasy" },
] as const satisfies readonly Recitateur[];

type Recitateur = { id: string; nom: string; mp3quran?: { lecture: number; dossier: string } };

export type IdRecitateur = (typeof RECITATEURS)[number]["id"];

export const REPETITIONS = {
  aucune: "Aucune",
  verset3: "Chaque verset 3 fois",
  passage3: "Le passage 3 fois",
  boucle: "Le passage en boucle",
} as const;

export type Repetition = keyof typeof REPETITIONS;

export type Piste = { sourate: number; verset: number; basmala: boolean };

const trois = (n: number) => String(n).padStart(3, "0");

export const lireRecitateur = (id: string): Recitateur | undefined => RECITATEURS.find((r) => r.id === id);

/** Bornes d'un verset dans l'enregistrement de la sourate, en secondes. */
export type Bornes = { debut: number; fin: number };
/** Indice 0 : ce qui précède le premier verset (basmala). */
export type Minutage = (Bornes | null)[];
export type Extrait = { url: string; bornes: Bornes | null };

export function extrait(id: IdRecitateur, piste: Piste, minutage: Minutage | null): Extrait | null {
  const mp3quran = lireRecitateur(id)?.mp3quran;
  if (mp3quran) {
    const bornes = minutage?.[piste.basmala ? 0 : piste.verset];
    return bornes ? { url: `${mp3quran.dossier}/${trois(piste.sourate)}.mp3`, bornes } : null;
  }
  // La basmala d'ouverture est le premier verset d'Al-Fatihah, du même récitateur.
  const [s, v] = piste.basmala ? [1, 1] : [piste.sourate, piste.verset];
  return { url: `https://everyayah.com/data/${id}/${trois(s)}${trois(v)}.mp3`, bornes: null };
}

/** Refuse un minutage incomplet ou incohérent plutôt que de jouer le mauvais verset. */
export function verifierMinutage(brut: unknown, versets: number): Minutage | null {
  if (!Array.isArray(brut)) return null;
  const minutage: Minutage = Array(versets + 1).fill(null);
  let precedente = 0;
  for (const e of brut) {
    const { ayah, start_time: debut, end_time: fin } = e ?? {};
    if (![ayah, debut, fin].every(Number.isInteger)) return null;
    if (ayah < 0 || ayah > versets || minutage[ayah] || debut < precedente || fin <= debut) return null;
    minutage[ayah] = { debut: debut / 1000, fin: fin / 1000 };
    precedente = fin;
  }
  return minutage.slice(1).every(Boolean) ? minutage : null;
}

/** Suite des versets à écouter. En boucle, le lecteur reprend au début. */
export function pistes(sourate: number, debut: number, fin: number, repetition: Repetition): Piste[] {
  const passage: Piste[] = [];
  for (let verset = debut; verset <= fin; verset++) {
    if (verset === 1 && sourate !== 1 && sourate !== 9) passage.push({ sourate, verset, basmala: true });
    for (let i = 0; i < (repetition === "verset3" ? 3 : 1); i++)
      passage.push({ sourate, verset, basmala: false });
  }
  return repetition === "passage3" ? [...passage, ...passage, ...passage] : passage;
}
