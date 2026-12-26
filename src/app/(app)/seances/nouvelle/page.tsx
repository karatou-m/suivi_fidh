import type { Metadata } from "next";
import { enregistrerSeance } from "@/app/actions";
import { ChampsDetails, ChampsPassage } from "@/components/champs-seance";
import { Formulaire } from "@/components/formulaire";
import { Titre } from "@/components/ui";
import { lirePlan } from "@/lib/contexte";
import { SOURATES } from "@/lib/sourates";
import type { TypeSeance } from "@/lib/types";

export const metadata: Metadata = { title: "Nouvelle séance" };

export default async function NouvelleSeance({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { profil, jour, plan, programme } = await lirePlan();
  const nombre = (nom: string) => Number(params[nom]) || 0;

  // Sans passage demandé, le formulaire propose l'étape en cours du programme.
  const etape = "etape" in plan.nouveau ? plan.nouveau.etape : programme[0];
  const demandee = SOURATES[nombre("sourate") - 1];
  const s = demandee ?? SOURATES[(etape?.surah_id ?? 114) - 1];
  const debut = demandee ? Math.min(Math.max(nombre("debut"), 1), s.versets) : (etape?.verse_start ?? 1);
  const fin = demandee ? nombre("fin") || s.versets : (etape?.verse_end ?? s.versets);
  const type: TypeSeance =
    params.type === "murajaa" || (!params.type && !demandee && etape?.kind === "evaluation") ? "murajaa" : "hifdh";

  return (
    <>
      <Titre>Nouvelle séance</Titre>
      <section className="page-carnet">
        <Formulaire action={enregistrerSeance} bouton="Enregistrer la séance" className="grid gap-5">
          <ChampsPassage jour={jour} initial={{ sourate: s.id, debut, fin: Math.min(Math.max(fin, debut), s.versets), type }} />
          <ChampsDetails initial={{
            duree: Math.max(1, type === "hifdh" ? profil.hifdh_minutes : 10),
            erreurs: 0, commentaires: "", tajwid: false, enseignant: false,
          }} />
        </Formulaire>
      </section>
    </>
  );
}
