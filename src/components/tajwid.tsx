"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";
import { TAJWID, type Reperes } from "@/lib/tajwid";
import { useReglage } from "./reglage";

const compatible = () => "highlights" in CSS;
const jamais = () => () => {};

/**
 * Colore les versets sans toucher au texte : le navigateur peint des intervalles
 * de caractères (CSS Custom Highlight). Découper les mots en balises casserait
 * les liaisons entre les lettres arabes. `reperes[n]` décrit l'élément `[data-tajwid="n"]`.
 */
export function useCouleursTajwid(zone: RefObject<HTMLElement | null>, reperes: Record<number, Reperes>) {
  const [reglage, regler] = useReglage("couleurs-tajwid", ["oui", "non"]);
  const choisies = reglage === "oui";
  const possible = useSyncExternalStore(jamais, compatible, () => true);

  useEffect(() => {
    if (!choisies || !possible || !zone.current) return;
    const familles = TAJWID.map(() => new Highlight());
    for (const element of zone.current.querySelectorAll<HTMLElement>("[data-tajwid]")) {
      const texte = element.firstChild;
      const suite = reperes[Number(element.dataset.tajwid)];
      if (!texte || !suite) continue;
      for (let i = 0; i < suite.length; i += 3) {
        const passage = new Range();
        passage.setStart(texte, suite[i]);
        passage.setEnd(texte, suite[i + 1]);
        familles[suite[i + 2]].add(passage);
      }
    }
    TAJWID.forEach((f, i) => CSS.highlights.set(`tajwid-${f.id}`, familles[i]));
    return () => TAJWID.forEach((f) => CSS.highlights.delete(`tajwid-${f.id}`));
  }, [choisies, possible, reperes, zone]);

  return { choisies, possible, choisir: (oui: boolean) => regler(oui ? "oui" : "non") };
}

const ECRITURES = { medine: "Mushaf de Médine", amiri: "Amiri" } as const;
type Ecriture = keyof typeof ECRITURES;

export function useEcriture() {
  return useReglage<Ecriture>("ecriture", ["medine", "amiri"]);
}

type Affichage = ReturnType<typeof useCouleursTajwid> & { ecriture: Ecriture; choisirEcriture: (e: Ecriture) => void };

export function ReglageAffichage({ choisies, possible, choisir, ecriture, choisirEcriture }: Affichage) {
  return (
    <section className="page-carnet mb-4 py-2!" aria-label="Affichage des versets">
      <label className="flex min-h-11 items-center justify-between gap-3 py-2 font-medium">
        Écriture
        <select className="champ w-auto! font-normal" value={ecriture} onChange={(e) => choisirEcriture(e.target.value as Ecriture)}>
          {Object.entries(ECRITURES).map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-3 font-medium">
        <input
          type="checkbox" className="size-5 accent-sapin" checked={choisies && possible} disabled={!possible}
          onChange={(e) => choisir(e.target.checked)}
        />
        Couleurs de Tajwid
      </label>
      {!possible && <p className="pb-2 text-sm text-doux">Les couleurs demandent iOS 17.2 ou un navigateur plus récent.</p>}
      {choisies && possible && (
        <details>
          <summary className="min-h-11 content-center text-sm font-medium text-sapin">Que veulent dire les couleurs ?</summary>
          <ul className="grid gap-2 pb-3 text-sm sm:grid-cols-2">
            {TAJWID.map((f) => (
              <li key={f.id} className="flex gap-2.5">
                <span aria-hidden className="mt-0.5 size-4 shrink-0 rounded-full" style={{ background: f.couleur }} />
                <span><strong className="font-medium">{f.nom}</strong> : {f.detail}</span>
              </li>
            ))}
          </ul>
          <p className="pb-3 text-sm text-doux">
            Repère de lecture, sans évaluation de votre récitation. Certaines règles ne sont pas colorées, comme le tafkhim ou l’idgham sans ghunnah d’un tanwin. En cas de doute, suivez votre Mushaf et votre enseignant.
          </p>
        </details>
      )}
    </section>
  );
}
