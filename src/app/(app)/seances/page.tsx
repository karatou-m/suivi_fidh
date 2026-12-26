import type { Metadata } from "next";
import Link from "next/link";
import { LigneSeance } from "@/components/seance";
import { Avis, Titre } from "@/components/ui";
import { lireSeances } from "@/lib/donnees";

export const metadata: Metadata = { title: "Séances" };

const PAR_PAGE = 30;

export default async function PageSeances({ searchParams }: {
  searchParams: Promise<{ supprimee?: string; page?: string }>;
}) {
  const [seances, params] = await Promise.all([lireSeances(), searchParams]);
  const pages = Math.max(1, Math.ceil(seances.length / PAR_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.page)) || 1));
  return (
    <>
      <Titre sous={seances.length ? `${seances.length} séance${seances.length > 1 ? "s" : ""} enregistrée${seances.length > 1 ? "s" : ""}` : undefined}>Séances</Titre>
      <div className="grid gap-4">
        {params.supprimee && <Avis>Séance supprimée. Ses effets ont été annulés.</Avis>}
        <Link href="/seances/nouvelle" className="bouton sm:justify-self-start">Saisir une séance</Link>
        <section className="page-carnet">
          {seances.length ? (
            <ul>{seances.slice((page - 1) * PAR_PAGE, page * PAR_PAGE).map((s) => <LigneSeance key={s.id} seance={s} />)}</ul>
          ) : (
            <p className="text-doux">Aucune séance pour l’instant. Commencez par le passage proposé dans le planning.</p>
          )}
        </section>
        {pages > 1 && (
          <nav className="flex justify-between" aria-label="Pages">
            {page > 1 ? <Link className="lien py-2" href={`/seances?page=${page - 1}`}>Plus récentes</Link> : <span />}
            <span className="py-2 text-sm text-doux">Page {page} sur {pages}</span>
            {page < pages ? <Link className="lien py-2" href={`/seances?page=${page + 1}`}>Plus anciennes</Link> : <span />}
          </nav>
        )}
      </div>
    </>
  );
}
