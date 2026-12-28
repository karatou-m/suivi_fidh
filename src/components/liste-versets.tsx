"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { marquerVersets, programmerSourate, validerMaitrise, type Etat } from "@/app/actions";
import { STATUT } from "@/lib/libelles";
import type { Passage, StatutSourate, Verset } from "@/lib/types";
import type { Reperes } from "@/lib/tajwid";
import { BarreLecture, Icone, ReglagesLecteur, useLecteur } from "./lecteur";
import { ReglageAffichage, useCouleursTajwid, useEcriture } from "./tajwid";
import { Avis, Etiquette, EtiquetteStatut } from "./ui";

function passages(sourate: number, choisis: Set<number>): Passage[] {
  const liste: Passage[] = [];
  for (const n of [...choisis].sort((a, b) => a - b)) {
    const p = liste.at(-1);
    if (p && p.verse_end === n - 1) p.verse_end = n;
    else liste.push({ surah_id: sourate, verse_start: n, verse_end: n });
  }
  return liste;
}

export function ListeVersets({
  sourate, textes, basmala, tajwid, versets, programmable, ecoute,
}: { sourate: number; textes: string[]; basmala: string | null; tajwid: { basmala: Reperes; versets: Reperes[] }; versets: Verset[]; programmable: boolean; ecoute: { debut: number; fin: number } }) {
  const [choisis, setChoisis] = useState<Set<number>>(new Set());
  const [etat, setEtat] = useState<Etat>({});
  const [enCours, demarrer] = useTransition();
  const lecteur = useLecteur(sourate);
  const zone = useRef<HTMLDivElement>(null);
  // Verset 0 : la basmala d'en-tête.
  const reperes = useMemo(() => [tajwid.basmala, ...tajwid.versets], [tajwid]);
  const couleurs = useCouleursTajwid(zone, reperes);
  const [ecriture, choisirEcriture] = useEcriture();
  const versetLu = lecteur.piste && !lecteur.piste.basmala ? lecteur.piste.verset : null;
  const suivi = new Map(versets.map((v) => [v.verse_number, v]));
  const tous = choisis.size === textes.length;

  useEffect(() => {
    if (versetLu) document.getElementById(`v${versetLu}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [versetLu]);

  function basculer(n: number) {
    const suivant = new Set(choisis);
    if (!suivant.delete(n)) suivant.add(n);
    setChoisis(suivant);
  }
  function appliquer(action: (p: Passage[]) => Promise<Etat>) {
    demarrer(async () => {
      const resultat = await action(passages(sourate, choisis));
      setEtat(resultat);
      if (!resultat.erreur) setChoisis(new Set());
    });
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link className="bouton" href={`/seances/nouvelle?sourate=${sourate}`}>Saisir une séance</Link>
        <button className="bouton-clair" onClick={() => setChoisis(tous ? new Set() : new Set(textes.map((_, i) => i + 1)))}>
          {tous ? "Tout désélectionner" : "Tout sélectionner"}
        </button>
        {programmable && (
          <button className="bouton-clair" disabled={enCours} onClick={() => demarrer(async () => setEtat((await programmerSourate(sourate)) ?? {}))}>
            Mettre au programme
          </button>
        )}
      </div>
      <ReglagesLecteur lecteur={lecteur} total={textes.length} initial={ecoute} />
      <ReglageAffichage {...couleurs} ecriture={ecriture} choisirEcriture={choisirEcriture} />
      <p className="mb-3 text-sm text-doux">Sélectionnez des versets pour changer leur statut ou valider leur maîtrise.</p>
      {(etat.erreur || etat.succes) && (
        <div className="mb-3"><Avis ton={etat.erreur ? "brique" : "vert"}>{etat.erreur ?? etat.succes}</Avis></div>
      )}

      <div ref={zone} data-ecriture={ecriture} className="page-carnet py-0!">
        {basmala && <p lang="ar" dir="rtl" data-tajwid={0} className="coran border-b border-ligne py-2 text-center">{basmala}</p>}
        <ol>
          {textes.map((texte, i) => {
            const n = i + 1;
            const v = suivi.get(n);
            return (
              <li key={n} id={`v${n}`} className="scroll-mt-6 border-t border-ligne first:border-t-0">
                <div className={`flex gap-2 py-3 has-checked:bg-mousse sm:gap-3 ${versetLu === n ? "bg-ambre-clair" : ""}`}>
                  <div className="flex w-13 shrink-0 flex-col items-center pt-3 text-sm text-doux tabular-nums">
                    <span className="flex items-center gap-1.5">
                      <input
                        id={`choix-${n}`} type="checkbox" className="size-5 accent-sapin" checked={choisis.has(n)}
                        onChange={() => basculer(n)} aria-label={`Verset ${n}`}
                      />
                      {n}
                    </span>
                    <button
                      type="button" className="grid size-11 place-content-center rounded-lg text-sapin hover:bg-mousse"
                      disabled={!lecteur.pret} aria-label={`Écouter le verset ${n}`} onClick={() => lecteur.lire(n, n)}
                    >
                      <Icone nom="lecture" />
                    </button>
                  </div>
                  <label htmlFor={`choix-${n}`} className="min-w-0 flex-1">
                    <span lang="ar" dir="rtl" data-tajwid={n} className="coran block text-right">{texte}</span>
                    {v && (
                      <span className="mt-1 flex flex-wrap gap-2">
                        <EtiquetteStatut statut={v.status} />
                        {v.mastery_validated_by && (
                          <Etiquette ton="vert">
                            {v.mastery_validated_by === "enseignant" ? "Maîtrise validée par l’enseignant" : "Maîtrise validée par vous"}
                          </Etiquette>
                        )}
                      </span>
                    )}
                  </label>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 mt-4 grid grid-cols-1 gap-2 md:bottom-4">
      <BarreLecture lecteur={lecteur} />
      {choisis.size > 0 && (
        <div className="grid gap-3 rounded-xl border border-ligne bg-page p-3 shadow-lg">
          <p className="flex items-center justify-between text-sm font-medium">
            {choisis.size} verset{choisis.size > 1 ? "s" : ""} sélectionné{choisis.size > 1 ? "s" : ""}
            <button className="lien px-2 py-1" onClick={() => setChoisis(new Set())}>Annuler</button>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <select
              className="champ" aria-label="Changer le statut" value="" disabled={enCours}
              onChange={(e) => { const s = e.target.value as StatutSourate; appliquer((p) => marquerVersets(p, s)); }}
            >
              <option value="" disabled>Statut…</option>
              {(["memorise", "a_consolider", "en_cours", "non_commence"] as const).map((s) => <option key={s} value={s}>{STATUT[s]}</option>)}
            </select>
            <select
              className="champ" aria-label="Valider la maîtrise" value="" disabled={enCours}
              onChange={(e) => {
                const par = e.target.value === "aucun" ? null : (e.target.value as "apprenant" | "enseignant");
                appliquer((p) => validerMaitrise(p, par));
              }}
            >
              <option value="" disabled>Maîtrise…</option>
              <option value="apprenant">Validée par moi</option>
              <option value="enseignant">Validée par l’enseignant</option>
              <option value="aucun">Retirer la validation</option>
            </select>
          </div>
        </div>
      )}
      </div>
    </>
  );
}
