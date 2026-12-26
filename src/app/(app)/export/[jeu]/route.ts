import { versCsv } from "@/lib/csv";
import { jourCourant, lireRevisions, lireSeances, lireVersets } from "@/lib/donnees";
import { MAITRISE, STATUT, TYPE } from "@/lib/libelles";
import { sourate } from "@/lib/sourates";

const JEUX: Record<string, () => Promise<string>> = {
  seances: async () =>
    versCsv(
      ["Date", "Numéro de sourate", "Sourate", "Du verset", "Au verset", "Type", "Durée (min)", "Erreurs",
        "Maîtrise", "Commentaires", "Tajwid contrôlé", "Validé par enseignant"],
      (await lireSeances()).map((s) => [
        s.date, s.surah_id, sourate(s.surah_id).nom, s.verse_start, s.verse_end, TYPE[s.type],
        s.duration_minutes, s.errors, MAITRISE[s.mastery], s.comments, s.tajwid_checked, s.tajwid_teacher_validated,
      ]),
    ),
  versets: async () =>
    versCsv(
      ["Numéro de sourate", "Sourate", "Verset", "Statut", "Mémorisé le", "Dernière évaluation",
        "Dernière révision", "Maîtrise validée le", "Validée par"],
      (await lireVersets()).map((v) => [
        v.surah_id, sourate(v.surah_id).nom, v.verse_number, STATUT[v.status], v.memorized_on,
        v.last_mastery && MAITRISE[v.last_mastery], v.last_reviewed_on, v.mastery_validated_on, v.mastery_validated_by,
      ]),
    ),
  revisions: async () => {
    const etats = { a_faire: "À faire", faite: "Faite", annulee: "Annulée" };
    return versCsv(
      ["Date prévue", "Numéro de sourate", "Sourate", "Du verset", "Au verset", "Étape", "Motif", "État", "Close le"],
      (await lireRevisions(false)).map((r) => [
        r.due_date, r.surah_id, sourate(r.surah_id).nom, r.verse_start, r.verse_end, `J+${r.interval_days}`,
        r.reason === "nouveau" ? "Nouveau Hifdh" : "À retravailler", etats[r.status], r.closed_on,
      ]),
    );
  },
};

export async function GET(_: Request, { params }: { params: Promise<{ jeu: string }> }) {
  const { jeu } = await params;
  if (!Object.hasOwn(JEUX, jeu)) return new Response("Export inconnu", { status: 404 });
  const jour = await jourCourant(); // vérifie aussi la connexion
  return new Response(await JEUX[jeu](), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hifdh-${jeu}-${jour}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
