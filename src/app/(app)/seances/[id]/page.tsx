import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { modifierSeance } from "@/app/actions";
import { ChampsDetails } from "@/components/champs-seance";
import { Formulaire } from "@/components/formulaire";
import { SupprimerSeance } from "@/components/supprimer-seance";
import { EtiquetteMaitrise, NomPassage, Titre } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { lireSeance } from "@/lib/donnees";
import { TYPE } from "@/lib/libelles";

export const metadata: Metadata = { title: "Séance" };

export default async function PageSeance({ params }: { params: Promise<{ id: string }> }) {
  const s = await lireSeance((await params).id);
  if (!s) notFound();
  return (
    <>
      <Titre sous={`${TYPE[s.type]}, ${formatDate(s.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`}>
        <NomPassage passage={s} />
      </Titre>
      <div className="grid gap-4">
        <section className="page-carnet">
          <p className="mb-4 flex items-center gap-2 text-sm">Évaluation <EtiquetteMaitrise maitrise={s.mastery} /></p>
          <Formulaire action={modifierSeance.bind(null, s.id)} bouton="Enregistrer les modifications">
            <ChampsDetails initial={{
              duree: s.duration_minutes, erreurs: s.errors, commentaires: s.comments,
              tajwid: s.tajwid_checked, enseignant: s.tajwid_teacher_validated,
            }} />
          </Formulaire>
        </section>
        <section className="page-carnet">
          <h2 className="text-lg font-semibold">Corriger le passage ou l’évaluation</h2>
          <p className="mt-1 mb-3 text-sm text-doux">
            Ils déterminent vos révisions. Supprimez la séance puis saisissez-la de nouveau : ses effets sur les versets et les révisions seront annulés.
          </p>
          <SupprimerSeance id={s.id} />
        </section>
      </div>
    </>
  );
}
