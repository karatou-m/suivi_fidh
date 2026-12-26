import type { Metadata } from "next";
import Link from "next/link";
import { BlocNouveau } from "@/components/nouveau";
import { LigneSeance } from "@/components/seance";
import { Avis, Etiquette, LigneTravail, NomPassage, Titre } from "@/components/ui";
import { lirePlan } from "@/lib/contexte";
import { formatDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Planning" };

export default async function Planning({ searchParams }: { searchParams: Promise<{ enregistre?: string }> }) {
  const { profil, jour, plan, revisions, programme, seancesDuJour } = await lirePlan();
  const { enregistre } = await searchParams;
  const { murajaa_minutes, hifdh_minutes, tajwid_minutes } = profil;

  const aVenir = new Map<string, typeof revisions>();
  for (const r of revisions)
    if (r.due_date > jour) aVenir.set(r.due_date, [...(aVenir.get(r.due_date) ?? []), r]);
  const premiereNonFaite = programme.findIndex((e) => !e.done_on);
  const debut = Math.max(0, premiereNonFaite === -1 ? programme.length - 7 : premiereNonFaite - 1);
  const suite = programme.slice(debut, debut + 7);

  return (
    <>
      <Titre sous={`${murajaa_minutes + hifdh_minutes + tajwid_minutes} minutes, ${formatDate(jour, { weekday: "long", day: "numeric", month: "long" })}`}>
        Planning du jour
      </Titre>
      <div className="grid gap-4">
        {enregistre && <Avis>Séance enregistrée. Le planning et les révisions sont à jour.</Avis>}

        <section className="page-carnet">
          <Entete titre="Muraja’a" minutes={murajaa_minutes} />
          {plan.revisions.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-semibold text-doux">Révisions programmées</h3>
              <ul>
                {plan.revisions.map((r) => (
                  <LigneTravail key={r.id} passage={r} type="murajaa">
                    J+{r.interval_days}
                    {r.reason === "a_retravailler" && ", révision rapprochée"}
                    {r.retard && `, prévue le ${formatDate(r.due_date, { day: "numeric", month: "long" })}`}
                  </LigneTravail>
                ))}
              </ul>
            </>
          )}
          {plan.roulement.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-semibold text-doux">Passages déjà mémorisés</h3>
              <ul>
                {plan.roulement.map((p) => (
                  <LigneTravail key={`${p.surah_id}-${p.verse_start}`} passage={p} type="murajaa">
                    {p.derniere ? `Révisé le ${formatDate(p.derniere, { day: "numeric", month: "long" })}` : "Pas encore révisé ici"}
                  </LigneTravail>
                ))}
              </ul>
            </>
          )}
          {!plan.revisions.length && !plan.roulement.length && (
            <p className="mt-2 text-doux">
              {plan.murajaaFaite.length ? "Vos révisions du jour sont terminées." : "Aucune révision prévue aujourd’hui."}
              {!profil.known_confirmed_on && (
                <> <Link className="lien" href="/profil#acquis">Confirmez vos sourates déjà mémorisées</Link> pour les réviser à tour de rôle.</>
              )}
            </p>
          )}
        </section>

        <section className="page-carnet">
          <Entete titre="Nouveau Hifdh" minutes={hifdh_minutes} />
          <div className="mt-3"><BlocNouveau nouveau={plan.nouveau} /></div>
        </section>

        <section className="page-carnet">
          <Entete titre="Tajwid et contrôle" minutes={tajwid_minutes} />
          <p className="mt-2 text-sm text-doux">
            Récitez le passage du jour devant votre enseignant, ou comparez-vous à un récitateur : touchez le nom d’un passage, puis « Écouter ». Notez ensuite le contrôle dans la séance : l’application n’évalue pas le Tajwid.
          </p>
        </section>

        {seancesDuJour.length > 0 && (
          <section className="page-carnet">
            <h2 className="text-lg font-semibold">Fait aujourd’hui</h2>
            <ul className="mt-2">{seancesDuJour.map((s) => <LigneSeance key={s.id} seance={s} />)}</ul>
          </section>
        )}

        {suite.length > 0 && (
          <section className="page-carnet">
            <h2 className="text-lg font-semibold">Programme</h2>
            <p className="mt-1 text-sm text-doux">Une étape par jour. Elle attend que la précédente soit suffisamment maîtrisée.</p>
            <ol className="mt-2">
              {suite.map((e) => (
                <li key={e.id} className="flex items-center gap-3 border-t border-ligne py-2.5 first:border-t-0">
                  <span className="w-14 shrink-0 text-sm text-doux tabular-nums">Jour {e.position}</span>
                  <span className="min-w-0 flex-1">
                    <NomPassage passage={e} />
                    {e.kind === "evaluation" && <span className="block text-sm text-doux">Révision intégrale et évaluation</span>}
                  </span>
                  {e.done_on && <Etiquette ton="vert">Fait</Etiquette>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {aVenir.size > 0 && (
          <section className="page-carnet">
            <h2 className="text-lg font-semibold">Révisions à venir</h2>
            <dl className="mt-2">
              {[...aVenir].slice(0, 14).map(([date, liste]) => (
                <div key={date} className="grid gap-1 border-t border-ligne py-2.5 first:border-t-0 sm:grid-cols-[9rem_1fr]">
                  <dt className="text-sm text-doux">{formatDate(date)}</dt>
                  {liste.map((r) => (
                    <dd key={r.id} className="sm:col-start-2">
                      <NomPassage passage={r} /> <span className="text-sm text-doux">J+{r.interval_days}</span>
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </>
  );
}

function Entete({ titre, minutes }: { titre: string; minutes: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-semibold">{titre}</h2>
      <span className="text-doux tabular-nums">{minutes} min</span>
    </div>
  );
}
