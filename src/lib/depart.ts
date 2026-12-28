import { SOURATES } from "./sourates";
import type { Profil } from "./types";

/** Première sourate non mémorisée dans le sens choisi, ou rien si tout est acquis. */
export function sourateSuivante(connues: ReadonlySet<number>, sens: Profil["direction"]): number | undefined {
  const ordre = sens === "desc" ? [...SOURATES].reverse() : SOURATES;
  return ordre.find((s) => !connues.has(s.id))?.id;
}

/** Lignes à enregistrer pour des versets acquis avant l'application : sans date, donc hors statistiques. */
export function versetsAcquis(sourate: number, jusqua = SOURATES[sourate - 1].versets) {
  return Array.from({ length: jusqua }, (_, i) => ({
    surah_id: sourate, verse_number: i + 1, status: "memorise" as const, source: "initial" as const,
  }));
}
