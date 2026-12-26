"use client";

import { useState, useTransition } from "react";
import { supprimerSeance } from "@/app/actions";
import { Avis } from "./ui";

export function SupprimerSeance({ id }: { id: string }) {
  const [confirmer, setConfirmer] = useState(false);
  const [erreur, setErreur] = useState<string>();
  const [enCours, demarrer] = useTransition();
  return (
    <div className="grid justify-items-start gap-3">
      {erreur && <Avis ton="brique">{erreur}</Avis>}
      {confirmer ? (
        <div className="flex flex-wrap gap-2">
          <button
            className="bouton bg-brique! hover:opacity-90" disabled={enCours}
            onClick={() => demarrer(async () => { setErreur((await supprimerSeance(id))?.erreur); setConfirmer(false); })}
          >
            {enCours ? "Suppression…" : "Supprimer définitivement"}
          </button>
          <button className="bouton-clair" onClick={() => setConfirmer(false)}>Annuler</button>
        </div>
      ) : (
        <button className="bouton-clair text-brique!" onClick={() => setConfirmer(true)}>Supprimer la séance</button>
      )}
    </div>
  );
}
