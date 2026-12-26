import type { Metadata } from "next";
import Link from "next/link";
import { GraphiqueSemaines } from "@/components/graphique-semaines";
import { LigneSeance } from "@/components/seance";
import { Barre, EtiquetteStatut, LigneTravail, Titre } from "@/components/ui";
import { formatDate, formatDuree } from "@/lib/dates";
import { jourCourant, lireSeances, lireVersets } from "@/lib/donnees";
import { MAITRISE } from "@/lib/libelles";
import { bilanSourates, enPassages } from "@/lib/plan";
import { SOURATES, TOTAL_VERSETS } from "@/lib/sourates";
import { parSemaine } from "@/lib/stats";
import type { Maitrise } from "@/lib/types";

export const metadata: Metadata = { title: "Statistiques" };

export default async function Statistiques() {
  const [seances, versets, jour] = await Promise.all([lireSeances(), lireVersets(), jourCourant()]);
  const bilans = bilanSourates(versets);
  const memorises = bilans.reduce((n, b) => n + b.memorises, 0);
  const valides = bilans.reduce((n, b) => n + b.valides, 0);
  const semaines = parSemaine(seances, jour, 12);
  const aRevoir = enPassages(versets.filter((v) => v.status === "a_consolider" || v.last_mastery === "a_retravailler"));
  const suivies = bilans.filter((b) => b.statut !== "non_commence").reverse();
  const minutes = seances.reduce((n, s) => n + s.duration_minutes, 0);

  return (
    <>
      <Titre>Statistiques</Titre>
      <div className="grid gap-4">
        <section className="page-carnet">
          <h2 className="text-lg font-semibold">Progression globale</h2>
          <p className="mt-1 mb-2 tabular-nums">
            {memorises.toLocaleString("fr-FR")} versets mémorisés sur {TOTAL_VERSETS.toLocaleString("fr-FR")}, dont {valides.toLocaleString("fr-FR")} à la maîtrise validée
          </p>
          <Barre part={memorises / TOTAL_VERSETS} libelle="Versets mémorisés" />
          <p className="mt-3 text-sm text-doux">{seances.length} séance{seances.length > 1 ? "s" : ""} · {formatDuree(minutes)} au total</p>
        </section>

        <section className="page-carnet">
          <h2 className="mb-3 text-lg font-semibold">Temps par semaine</h2>
          <GraphiqueSemaines semaines={semaines} />
          <details className="mt-3">
            <summary className="lien py-2 text-sm">Voir le tableau</summary>
            <div className="overflow-x-auto">
              <table className="mt-2 w-full text-right text-sm tabular-nums">
                <thead className="text-doux">
                  <tr><th className="py-1 text-left font-medium">Semaine du</th><th className="font-medium">Hifdh</th><th className="font-medium">Muraja’a</th><th className="font-medium">Séances</th></tr>
                </thead>
                <tbody>
                  {[...semaines].reverse().map((s) => (
                    <tr key={s.debut} className="border-t border-ligne">
                      <th className="py-1.5 text-left font-normal">{formatDate(s.debut, { day: "numeric", month: "short", year: "numeric" })}</th>
                      <td>{s.hifdh} min</td><td>{s.murajaa} min</td><td>{s.seances}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>

        <section className="page-carnet">
          <h2 className="text-lg font-semibold">Passages à revoir</h2>
          {aRevoir.length ? (
            <ul className="mt-2">
              {aRevoir.map((p) => <LigneTravail key={`${p.surah_id}-${p.verse_start}`} passage={p} type="murajaa" />)}
            </ul>
          ) : <p className="mt-2 text-doux">Aucun passage fragile en ce moment.</p>}
        </section>

        <section className="page-carnet">
          <h2 className="text-lg font-semibold">Progression par sourate</h2>
          {suivies.length ? (
            <ul className="mt-2">
              {suivies.map((b) => {
                const s = SOURATES[b.id - 1];
                return (
                  <li key={b.id} className="border-t border-ligne py-2.5 first:border-t-0">
                    <Link href={`/sourates/${b.id}`} className="mb-1.5 flex items-center justify-between gap-3 hover:underline">
                      <span>{s.nom} <span className="text-sm text-doux tabular-nums">{b.memorises} / {s.versets}</span></span>
                      <EtiquetteStatut statut={b.statut} />
                    </Link>
                    <Barre part={b.memorises / s.versets} libelle={s.nom} />
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-2 text-doux">Aucune sourate commencée.</p>}
        </section>

        <section className="page-carnet">
          <h2 className="text-lg font-semibold">Historique des évaluations</h2>
          <dl className="mt-3 grid grid-cols-3 gap-3">
            {(Object.keys(MAITRISE) as Maitrise[]).map((m) => (
              <div key={m}>
                <dt className="text-sm text-doux">{MAITRISE[m]}</dt>
                <dd className="text-xl font-semibold tabular-nums">{seances.filter((s) => s.mastery === m).length}</dd>
              </div>
            ))}
          </dl>
          {seances.length > 0 && <ul className="mt-3">{seances.slice(0, 10).map((s) => <LigneSeance key={s.id} seance={s} />)}</ul>}
          {seances.length > 10 && <Link href="/seances" className="lien text-sm">Toutes les séances</Link>}
        </section>

        <section className="page-carnet">
          <h2 className="text-lg font-semibold">Exporter en CSV</h2>
          <p className="mt-1 mb-3 text-sm text-doux">Fichiers lisibles dans Excel ou Numbers.</p>
          <div className="flex flex-wrap gap-2">
            <a className="bouton-clair" href="/export/seances" download>Séances</a>
            <a className="bouton-clair" href="/export/versets" download>Versets</a>
            <a className="bouton-clair" href="/export/revisions" download>Révisions</a>
          </div>
        </section>
      </div>
    </>
  );
}
