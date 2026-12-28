import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListeVersets } from "@/components/liste-versets";
import { EtiquetteStatut } from "@/components/ui";
import { lireProgramme, lireVersets } from "@/lib/donnees";
import { bilanSourates } from "@/lib/plan";
import { SOURATES, texteSourate } from "@/lib/sourates";
import { reperesTajwid } from "@/lib/tajwid";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ debut?: string; fin?: string }>;
};

const trouver = (id: string) => (/^\d{1,3}$/.test(id) ? SOURATES[Number(id) - 1] : undefined);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: trouver((await params).id)?.nom };
}

export default async function PageSourate({ params, searchParams }: Props) {
  const s = trouver((await params).id);
  if (!s) notFound();
  const [textes, fatiha, reperes, reperesFatiha, versets, programme] = await Promise.all([
    texteSourate(s.id), texteSourate(1), reperesTajwid(s.id), reperesTajwid(1), lireVersets(s.id), lireProgramme(),
  ]);
  const auProgramme = programme.some((e) => !e.done_on && e.surah_id === s.id);
  const demande = await searchParams;
  const borner = (n: string | undefined, defaut: number) => Math.min(s.versets, Math.max(1, Math.floor(Number(n)) || defaut));
  const debut = borner(demande.debut, 1);
  const fin = Math.max(debut, borner(demande.fin, s.versets));
  const bilan = bilanSourates(versets)[s.id - 1];
  return (
    <>
      <nav className="mb-4 flex justify-between text-sm" aria-label="Sourates voisines">
        {s.id > 1 ? <Link className="lien py-2" href={`/sourates/${s.id - 1}`}>{SOURATES[s.id - 2].nom}</Link> : <span />}
        <Link className="lien py-2" href="/sourates">Toutes les sourates</Link>
        {s.id < 114 ? <Link className="lien py-2" href={`/sourates/${s.id + 1}`}>{SOURATES[s.id].nom}</Link> : <span />}
      </nav>
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-sapin sm:text-3xl">{s.id}. {s.nom}</h1>
          <p className="mt-1 text-doux">{s.sens} · {s.versets} versets · {s.revelation}</p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <EtiquetteStatut statut={bilan.statut} />
            <span className="tabular-nums">{bilan.memorises} mémorisé{bilan.memorises > 1 ? "s" : ""}, {bilan.valides} maîtrisé{bilan.valides > 1 ? "s" : ""}</span>
          </p>
        </div>
        <p lang="ar" dir="rtl" className="font-coran text-4xl leading-relaxed">{s.nomArabe}</p>
      </header>
      <ListeVersets
        key={`${s.id}-${debut}-${fin}`}
        ecoute={{ debut, fin }}
        sourate={s.id}
        textes={textes}
        // En tête de sourate, sauf Al-Fatihah (premier verset) et At-Tawbah.
        basmala={s.id === 1 || s.id === 9 ? null : fatiha[0]}
        tajwid={{ basmala: reperesFatiha[0], versets: reperes }}
        versets={versets}
        programmable={!auProgramme && bilan.memorises < s.versets}
      />
      <p className="mt-6 text-sm text-doux">
        Texte Hafs du Mushaf de Médine, publié par QuranEnc et comparé au texte du Complexe du Roi Fahd. Écriture « Mushaf de Médine » : police Hafs du Complexe du Roi Fahd. Votre Mushaf et votre enseignant restent la référence. Récitations : <a className="lien" href="https://everyayah.com">EveryAyah</a> et <a className="lien" href="https://mp3quran.net">MP3Quran</a>.
        Couleurs : légende du Mushaf de Tajwid de Dar al-Maarifa, d’après <a className="lien" href="https://github.com/quran-ws/quran-tajweed">Quranpedia</a> recoupé avec <a className="lien" href="https://github.com/cpfair/quran-tajweed">quran-tajweed</a> (<a className="lien" href="https://creativecommons.org/licenses/by/4.0/deed.fr">CC BY 4.0</a>).
      </p>
    </>
  );
}
