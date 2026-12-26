"use client";

import Link from "next/link";
import { useState } from "react";
import { STATUT } from "@/lib/libelles";
import type { BilanSourate } from "@/lib/plan";
import { SOURATES } from "@/lib/sourates";
import type { StatutSourate } from "@/lib/types";
import { Barre, EtiquetteStatut } from "./ui";

const simplifier = (t: string) => t.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

export function ListeSourates({ bilans }: { bilans: BilanSourate[] }) {
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<StatutSourate | "">("");
  const cherche = simplifier(recherche);
  const visibles = SOURATES.filter(
    (s) =>
      (!filtre || bilans[s.id - 1].statut === filtre) &&
      (!cherche || String(s.id) === cherche || simplifier(s.nom + s.sens + s.nomArabe).includes(cherche)),
  );
  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <input
          className="champ" type="search" aria-label="Rechercher une sourate" placeholder="Nom ou numéro"
          value={recherche} onChange={(e) => setRecherche(e.target.value)}
        />
        <select className="champ" aria-label="Filtrer par statut" value={filtre} onChange={(e) => setFiltre(e.target.value as StatutSourate | "")}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT).map(([cle, nom]) => <option key={cle} value={cle}>{nom}</option>)}
        </select>
      </div>
      {visibles.length === 0 && <p className="text-doux">Aucune sourate ne correspond.</p>}
      <ul className="page-carnet py-0!">
        {visibles.map((s) => {
          const b = bilans[s.id - 1];
          return (
            <li key={s.id} className="border-t border-ligne first:border-t-0">
              <Link href={`/sourates/${s.id}`} className="block py-3 hover:bg-papier/60">
                <span className="flex items-center gap-3">
                  <span className="w-8 shrink-0 text-sm text-doux tabular-nums">{s.id}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{s.nom}</span>
                    <span className="block text-sm text-doux">{s.sens} · {s.versets} versets</span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span lang="ar" dir="rtl" className="font-coran text-xl leading-normal">{s.nomArabe}</span>
                    <EtiquetteStatut statut={b.statut} />
                  </span>
                </span>
                {b.statut === "en_cours" && (
                  <span className="mt-2 block pl-11">
                    <Barre part={b.memorises / s.versets} libelle={`${s.nom} : ${b.memorises} versets sur ${s.versets}`} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
