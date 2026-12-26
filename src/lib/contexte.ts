import { cache } from "react";
import { jourCourant, lireProfil, lireProgramme, lireRevisions, lireSeances, lireVersets } from "./donnees";
import { construirePlan } from "./plan";

export const lirePlan = cache(async () => {
  const [profil, jour, versets, revisions, programme, seances] = await Promise.all([
    lireProfil(), jourCourant(), lireVersets(), lireRevisions(), lireProgramme(), lireSeances(),
  ]);
  const seancesDuJour = seances.filter((s) => s.date === jour);
  return {
    profil, jour, versets, revisions, programme, seances, seancesDuJour,
    plan: construirePlan({ jour, profil, versets, revisions, programme, seancesDuJour }),
  };
});
