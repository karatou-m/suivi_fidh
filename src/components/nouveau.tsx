import type { Nouveau } from "@/lib/plan";
import { Etiquette, LigneTravail, NomPassage } from "./ui";

/** Étape du programme : nouveaux versets, évaluation, ou consolidation d'abord. */
export function BlocNouveau({ nouveau: n }: { nouveau: Nouveau }) {
  if (n.etat === "termine")
    return <p className="text-doux">Toutes les sourates sont mémorisées. Le programme se consacre à la Muraja’a.</p>;
  if (n.etat === "fait")
    return (
      <p className="flex items-center justify-between gap-3">
        <NomPassage passage={n.etape} />
        <Etiquette ton="vert">Fait aujourd’hui</Etiquette>
      </p>
    );
  if (n.etat === "consolider")
    return (
      <>
        <p className="text-sm text-ambre">Pas de nouveaux versets aujourd’hui. Consolidez d’abord :</p>
        <ul>
          {n.passages.map((p) => (
            <LigneTravail key={`${p.surah_id}-${p.verse_start}`} passage={p} type="murajaa" />
          ))}
        </ul>
        <p className="mt-2 text-sm text-doux">Ensuite : <NomPassage passage={n.etape} /></p>
      </>
    );
  return (
    <ul>
      <LigneTravail passage={n.etape} type={n.etape.kind === "evaluation" ? "murajaa" : "hifdh"}>
        {n.etape.kind === "evaluation"
          ? "Révision intégrale et évaluation"
          : n.reprise
            ? "À reprendre avant d’avancer"
            : "Nouveaux versets"}
        {n.dejaTenteAujourdhui && ". Déjà travaillé aujourd’hui, à reprendre demain."}
      </LigneTravail>
    </ul>
  );
}
