import type { Maitrise, StatutSourate, TypeSeance } from "./types";

export const MAITRISE: Record<Maitrise, string> = {
  bon: "Bon",
  moyen: "Moyen",
  a_retravailler: "À retravailler",
};
export const TYPE: Record<TypeSeance, string> = { hifdh: "Nouveau Hifdh", murajaa: "Muraja’a" };
export const STATUT: Record<StatutSourate, string> = {
  non_commence: "Non commencé",
  en_cours: "En cours",
  memorise: "Mémorisé",
  a_consolider: "À consolider",
};
