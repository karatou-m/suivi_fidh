import { ajouterJours, lundi } from "./dates";
import type { Seance } from "./types";

export type Semaine = { debut: string; hifdh: number; murajaa: number; seances: number };

/** Minutes par semaine (lundi à dimanche), semaines vides comprises. */
export function parSemaine(seances: Seance[], jour: string, nombre: number): Semaine[] {
  const premiere = ajouterJours(lundi(jour), -7 * (nombre - 1));
  const semaines = Array.from({ length: nombre }, (_, i) => ({
    debut: ajouterJours(premiere, 7 * i),
    hifdh: 0,
    murajaa: 0,
    seances: 0,
  }));
  for (const s of seances) {
    const semaine = semaines.find((x) => x.debut === lundi(s.date));
    if (!semaine) continue;
    semaine[s.type] += s.duration_minutes;
    semaine.seances++;
  }
  return semaines;
}
