"use client";

import { useState } from "react";
import { demarrer } from "@/app/actions";
import { sourateSuivante } from "@/lib/depart";
import { SOURATES } from "@/lib/sourates";
import type { Profil } from "@/lib/types";
import { ChoixSourates } from "./choix-sourates";
import { Formulaire } from "./formulaire";

export function FormulaireDepart({ profil }: { profil: Profil }) {
  const [connues, setConnues] = useState<ReadonlySet<number>>(new Set());
  const [sens, setSens] = useState(profil.direction);
  const [voulue, setVoulue] = useState<number | null>(null);
  const [verset, setVerset] = useState(1);
  // Le choix fait à la main tient tant que la sourate n'est pas cochée comme acquise.
  const depart = voulue && !connues.has(voulue) ? voulue : sourateSuivante(connues, sens);
  const premier = depart === voulue ? verset : 1;
  const restantes = (sens === "desc" ? [...SOURATES].reverse() : SOURATES).filter((s) => !connues.has(s.id));

  return (
    <Formulaire
      bouton="Commencer"
      action={(etat, donnees) => {
        donnees.set("fuseau", Intl.DateTimeFormat().resolvedOptions().timeZone);
        return demarrer(etat, donnees);
      }}
    >
      <section className="page-carnet grid gap-3">
        <label className="grid gap-1 text-sm font-medium">Prénom ou surnom (facultatif)
          <input className="champ" name="nom" maxLength={80} autoComplete="given-name" defaultValue={profil.display_name} />
        </label>
        <label className="grid gap-1 text-sm font-medium">Niveau
          <select className="champ" name="niveau" defaultValue="debutant">
            <option value="debutant">Débutant</option>
            <option value="moyen">Moyen</option>
            <option value="avance">Avancé</option>
          </select>
        </label>
      </section>

      <section className="page-carnet">
        <h2 className="text-lg font-semibold">Quelles sourates connaissez-vous déjà ?</h2>
        <p className="mt-1 mb-4 text-sm text-doux">Cochez celles que vous savez réciter en entier : elles entreront dans vos révisions. Si vous débutez, ne cochez rien.</p>
        <ChoixSourates choisies={connues} changer={setConnues} />
      </section>

      <section className="page-carnet grid gap-3">
        <h2 className="text-lg font-semibold">Par où voulez-vous commencer ?</h2>
        <label className="grid gap-1 text-sm font-medium">Sens de progression
          <select className="champ" name="sens" value={sens} onChange={(e) => setSens(e.target.value as Profil["direction"])}>
            <option value="desc">D’An-Nas (114) vers Al-Fatihah (1)</option>
            <option value="asc">D’Al-Fatihah (1) vers An-Nas (114)</option>
          </select>
        </label>
        {depart ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid content-start gap-1 text-sm font-medium">Première sourate à apprendre
              <select className="champ" name="depart" value={depart} onChange={(e) => { setVoulue(Number(e.target.value)); setVerset(1); }}>
                {restantes.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.nom}</option>)}
              </select>
            </label>
            <label className="grid content-start gap-1 text-sm font-medium">À partir du verset
              <select className="champ" name="verset" value={premier} onChange={(e) => { setVoulue(depart); setVerset(Number(e.target.value)); }}>
                {Array.from({ length: SOURATES[depart - 1].versets }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
              </select>
            </label>
          </div>
        ) : (
          <p className="text-sm">Vous connaissez les 114 sourates : votre programme sera fait de révisions.</p>
        )}
        {premier > 1 && (
          <p className="text-sm text-doux">
            {premier === 2 ? "Le verset 1 sera compté" : `Les versets 1 à ${premier - 1} seront comptés`} comme déjà mémorisé{premier > 2 && "s"}.
          </p>
        )}
        <label className="grid gap-1 text-sm font-medium">Nouveaux versets par jour
          <input className="champ" type="number" inputMode="numeric" name="nouveaux" min={1} max={50} defaultValue={profil.new_verses_per_day} required />
        </label>
      </section>
    </Formulaire>
  );
}
