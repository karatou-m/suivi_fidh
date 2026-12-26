import type { Metadata } from "next";
import { confirmerAcquis, deconnexion, modifierProfil } from "@/app/actions";
import { Formulaire } from "@/components/formulaire";
import { Titre } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { lireProfil } from "@/lib/donnees";
import { SOURATES } from "@/lib/sourates";

export const metadata: Metadata = { title: "Profil" };

export default async function PageProfil() {
  const p = await lireProfil();
  const options = [...SOURATES].reverse().map((s) => <option key={s.id} value={s.id}>{s.id}. {s.nom}</option>);
  return (
    <>
      <Titre sous="Objectif : mémoriser les 114 sourates du Coran.">Profil</Titre>
      <div className="grid gap-4">
        <section id="acquis" className="page-carnet scroll-mt-6">
          <h2 className="text-lg font-semibold">Sourates déjà mémorisées</h2>
          <p className="mt-1 mb-4 text-sm text-doux">
            {p.known_confirmed_on
              ? `Confirmées le ${formatDate(p.known_confirmed_on, { day: "numeric", month: "long", year: "numeric" })}. Vous pouvez corriger l’intervalle ; les versets travaillés depuis sont conservés.`
              : "À confirmer pour les compter et les réviser à tour de rôle. Une exception se corrige ensuite dans la page de la sourate."}
          </p>
          <Formulaire action={confirmerAcquis} bouton={p.known_confirmed_on ? "Corriger" : "Confirmer"}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Champ nom="De"><select className="champ" name="a" defaultValue={p.known_to}>{options}</select></Champ>
              <Champ nom="Jusqu’à"><select className="champ" name="de" defaultValue={p.known_from}>{options}</select></Champ>
            </div>
          </Formulaire>
        </section>

        <section className="page-carnet">
          <h2 className="mb-4 text-lg font-semibold">Réglages</h2>
          <Formulaire action={modifierProfil} bouton="Enregistrer" className="grid gap-5">
            <Champ nom="Prénom (facultatif)"><input className="champ" name="nom" maxLength={80} defaultValue={p.display_name} autoComplete="given-name" /></Champ>

            <fieldset>
              <legend className="mb-2 font-semibold">Temps quotidien, en minutes</legend>
              <div className="grid grid-cols-3 gap-3">
                <Nombre nom="Muraja’a" name="min_murajaa" min={0} max={600} valeur={p.murajaa_minutes} />
                <Nombre nom="Hifdh" name="min_hifdh" min={0} max={600} valeur={p.hifdh_minutes} />
                <Nombre nom="Tajwid" name="min_tajwid" min={0} max={600} valeur={p.tajwid_minutes} />
              </div>
            </fieldset>

            <fieldset className="grid gap-3">
              <legend className="mb-2 font-semibold">Programme</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <Nombre nom="Nouveaux versets par jour" name="nouveaux" min={1} max={50} valeur={p.new_verses_per_day} />
                <Nombre nom="Versets révisés par jour" name="revises" min={0} max={1000} valeur={p.murajaa_verses_per_day} />
              </div>
              <Champ nom="Maîtrise exigée avant de nouveaux versets">
                <select className="champ" name="exigence" defaultValue={p.required_mastery}>
                  <option value="moyen">Moyen ou bon</option>
                  <option value="bon">Bon uniquement</option>
                </select>
              </Champ>
              <Champ nom="Sens de progression">
                <select className="champ" name="sens" defaultValue={p.direction}>
                  <option value="desc">D’An-Nas (114) vers Al-Fatihah (1)</option>
                  <option value="asc">D’Al-Fatihah (1) vers An-Nas (114)</option>
                </select>
              </Champ>
            </fieldset>

            <fieldset className="grid gap-3">
              <legend className="mb-2 font-semibold">Niveau</legend>
              <Champ nom="Niveau actuel">
                <select className="champ" name="niveau" defaultValue={p.level}>
                  <option value="debutant">Débutant</option>
                  <option value="moyen">Moyen</option>
                  <option value="avance">Avancé</option>
                </select>
              </Champ>
              <Champ nom="Précisions"><textarea className="champ" name="notes" rows={2} maxLength={500} defaultValue={p.level_notes} /></Champ>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input className="size-5 shrink-0 accent-sapin" type="checkbox" name="acquis_tajwid" defaultChecked={p.known_with_tajwid} />
                Les sourates déjà apprises ont été mémorisées avec Tajwid
              </label>
            </fieldset>

            <Champ nom="Fuseau horaire"><input className="champ" name="fuseau" defaultValue={p.timezone} required /></Champ>
          </Formulaire>
        </section>

        <form action={deconnexion}><button className="bouton-clair">Se déconnecter</button></form>
      </div>
    </>
  );
}

function Champ({ nom, children }: { nom: string; children: React.ReactNode }) {
  return <label className="grid content-start gap-1 text-sm font-medium">{nom}{children}</label>;
}

function Nombre({ nom, name, min, max, valeur }: { nom: string; name: string; min: number; max: number; valeur: number }) {
  return (
    <Champ nom={nom}>
      <input className="champ" type="number" inputMode="numeric" name={name} min={min} max={max} defaultValue={valeur} required />
    </Champ>
  );
}
