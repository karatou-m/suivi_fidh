import Link from "next/link";
import { GraphiqueSemaines } from "@/components/graphique-semaines";
import { BlocNouveau } from "@/components/nouveau";
import { LigneSeance } from "@/components/seance";
import { Barre, LigneTravail, Titre } from "@/components/ui";
import { lirePlan } from "@/lib/contexte";
import { ajouterJours, formatDate, formatDuree, lundi } from "@/lib/dates";
import { bilanSourates } from "@/lib/plan";
import { TOTAL_VERSETS } from "@/lib/sourates";
import { parSemaine } from "@/lib/stats";

export default async function Accueil() {
  const { profil, jour, versets, seances, seancesDuJour, plan } = await lirePlan();
  const bilans = bilanSourates(versets);
  const sourates = bilans.filter((b) => b.statut === "memorise" || b.statut === "a_consolider").length;
  const memorises = bilans.reduce((n, b) => n + b.memorises, 0);
  const valides = bilans.reduce((n, b) => n + b.valides, 0);
  const objectif = profil.murajaa_minutes + profil.hifdh_minutes + profil.tajwid_minutes;
  const faites = seancesDuJour.reduce((n, s) => n + s.duration_minutes, 0);
  const total = seances.reduce((n, s) => n + s.duration_minutes, 0);
  const debutSemaine = lundi(jour);
  const semaine = seances.filter((s) => s.date >= debutSemaine && s.date < ajouterJours(debutSemaine, 7));
  const nouveauxSemaine = versets.filter((v) => v.memorized_on && v.memorized_on >= debutSemaine).length;
  const aReviser = [...plan.revisions, ...plan.roulement];

  return (
    <>
      <Titre sous={formatDate(jour, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}>
        {profil.display_name ? `Salam, ${profil.display_name}` : "Aujourd’hui"}
      </Titre>

      {!profil.known_confirmed_on && (
        <section className="mb-5 rounded-xl bg-ambre-clair p-4 text-ambre">
          <h2 className="text-lg font-semibold">Confirmez vos sourates déjà mémorisées</h2>
          <p className="mt-1 text-sm">Le profil propose d’An-Nas (114) à Al-Mutaffifin (83). Elles entreront dans vos révisions après confirmation.</p>
          <Link href="/profil#acquis" className="bouton mt-3">Vérifier et confirmer</Link>
        </section>
      )}

      <div className="grid gap-4">
        <section className="page-carnet">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">Objectif du jour</h2>
            <p className="tabular-nums"><strong className="text-xl">{faites}</strong> <span className="text-doux">/ {objectif} min</span></p>
          </div>
          <div className="mt-3"><Barre part={objectif ? faites / objectif : 0} libelle="Temps du jour" /></div>
          <div className="mt-4 border-t border-ligne pt-3"><BlocNouveau nouveau={plan.nouveau} /></div>
        </section>

        <section className="page-carnet">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">Révisions du jour</h2>
            <Link href="/planning" className="lien shrink-0 text-sm">Tout le planning</Link>
          </div>
          {aReviser.length ? (
            <ul className="mt-2">
              {aReviser.slice(0, 4).map((p) => (
                <LigneTravail key={`${p.surah_id}-${p.verse_start}-${p.verse_end}`} passage={p} type="murajaa" />
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-doux">
              {plan.murajaaFaite.length ? "Vos révisions du jour sont terminées." : "Aucune révision prévue aujourd’hui."}
            </p>
          )}
          {aReviser.length > 4 && <p className="mt-1 text-sm text-doux">et {aReviser.length - 4} autres passages</p>}
        </section>

        <section className="page-carnet">
          <h2 className="text-lg font-semibold">Progression du Hifdh</h2>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-sapin">
            {(memorises / TOTAL_VERSETS).toLocaleString("fr-FR", { style: "percent", maximumFractionDigits: 1 })}
          </p>
          <div className="mt-2"><Barre part={memorises / TOTAL_VERSETS} libelle="Versets mémorisés" /></div>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Chiffre nom="Sourates mémorisées" valeur={`${sourates} / 114`} />
            <Chiffre nom="Versets mémorisés" valeur={`${memorises.toLocaleString("fr-FR")} / ${TOTAL_VERSETS.toLocaleString("fr-FR")}`} />
            <Chiffre nom="Maîtrise validée" valeur={`${valides.toLocaleString("fr-FR")} verset${valides > 1 ? "s" : ""}`} />
            <Chiffre nom="Temps total" valeur={formatDuree(total)} />
          </dl>
        </section>

        <section className="page-carnet">
          <h2 className="text-lg font-semibold">Cette semaine</h2>
          <p className="mt-1 mb-4 text-sm text-doux">
            {formatDuree(semaine.reduce((n, s) => n + s.duration_minutes, 0))} en {semaine.length} séance{semaine.length > 1 ? "s" : ""}, {nouveauxSemaine} nouveau{nouveauxSemaine > 1 ? "x" : ""} verset{nouveauxSemaine > 1 ? "s" : ""}.
          </p>
          <GraphiqueSemaines semaines={parSemaine(seances, jour, 8)} />
        </section>

        <section className="page-carnet">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">Dernières séances</h2>
            {seances.length > 0 && <Link href="/seances" className="lien text-sm">Toutes</Link>}
          </div>
          {seances.length ? (
            <ul className="mt-2">{seances.slice(0, 5).map((s) => <LigneSeance key={s.id} seance={s} />)}</ul>
          ) : (
            <p className="mt-2 text-doux">Votre première séance apparaîtra ici.</p>
          )}
          <Link href="/seances/nouvelle" className="bouton mt-4">Saisir une séance</Link>
        </section>
      </div>
    </>
  );
}

function Chiffre({ nom, valeur }: { nom: string; valeur: string }) {
  return (
    <div>
      <dt className="text-sm text-doux">{nom}</dt>
      <dd className="font-semibold tabular-nums">{valeur}</dd>
    </div>
  );
}
