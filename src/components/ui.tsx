import Link from "next/link";
import { MAITRISE, STATUT } from "@/lib/libelles";
import { libelleVersets, sourate } from "@/lib/sourates";
import type { Maitrise, Passage, StatutSourate, TypeSeance } from "@/lib/types";

const TONS = {
  vert: "bg-mousse text-sapin",
  ambre: "bg-ambre-clair text-ambre",
  brique: "bg-brique-clair text-brique",
  neutre: "border border-ligne text-doux",
};

export function Etiquette({ ton, children }: { ton: keyof typeof TONS; children: React.ReactNode }) {
  return (
    <span className={`inline-block shrink-0 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONS[ton]}`}>
      {children}
    </span>
  );
}

export function EtiquetteStatut({ statut }: { statut: StatutSourate }) {
  const ton = { non_commence: "neutre", en_cours: "ambre", memorise: "vert", a_consolider: "brique" } as const;
  return <Etiquette ton={ton[statut]}>{STATUT[statut]}</Etiquette>;
}

export function EtiquetteMaitrise({ maitrise }: { maitrise: Maitrise }) {
  const ton = { bon: "vert", moyen: "ambre", a_retravailler: "brique" } as const;
  return <Etiquette ton={ton[maitrise]}>{MAITRISE[maitrise]}</Etiquette>;
}

export function NomPassage({ passage }: { passage: Passage }) {
  return (
    <span>
      <span className="font-medium">{sourate(passage.surah_id).nom}</span>
      <span className="text-doux"> ({passage.surah_id}), {libelleVersets(passage)}</span>
    </span>
  );
}

export function Barre({ part, libelle }: { part: number; libelle: string }) {
  const pourcent = Math.min(100, Math.max(0, part * 100));
  return (
    <div
      role="progressbar"
      aria-label={libelle}
      aria-valuenow={Math.round(pourcent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 overflow-hidden rounded-full bg-mousse"
    >
      <div className="h-full rounded-full bg-hifdh" style={{ width: `${pourcent}%` }} />
    </div>
  );
}

export function Titre({ children, sous }: { children: React.ReactNode; sous?: React.ReactNode }) {
  return (
    <header className="mb-5">
      <h1 className="text-2xl font-semibold text-sapin sm:text-3xl">{children}</h1>
      {sous && <p className="mt-1 text-doux">{sous}</p>}
    </header>
  );
}

export function Avis({ ton = "vert", children }: { ton?: "vert" | "ambre" | "brique"; children: React.ReactNode }) {
  return (
    <div role={ton === "brique" ? "alert" : "status"} className={`rounded-lg px-4 py-3 text-sm ${TONS[ton]}`}>
      {children}
    </div>
  );
}

export function lienSeance(p: Passage, type: TypeSeance): string {
  return `/seances/nouvelle?sourate=${p.surah_id}&debut=${p.verse_start}&fin=${p.verse_end}&type=${type}`;
}

export function LigneTravail({
  passage, type, children, libelle = "Saisir",
}: { passage: Passage; type: TypeSeance; children?: React.ReactNode; libelle?: string }) {
  return (
    <li className="flex items-center justify-between gap-3 border-t border-ligne py-3 first:border-t-0">
      <div className="min-w-0">
        <Link href={`/sourates/${passage.surah_id}?debut=${passage.verse_start}&fin=${passage.verse_end}`} className="hover:underline">
          <NomPassage passage={passage} />
        </Link>
        {children && <div className="mt-1 text-sm text-doux">{children}</div>}
      </div>
      <Link href={lienSeance(passage, type)} className="bouton-clair shrink-0">
        {libelle}
        <span className="sr-only"> la séance : {sourate(passage.surah_id).nom}, {libelleVersets(passage)}</span>
      </Link>
    </li>
  );
}
