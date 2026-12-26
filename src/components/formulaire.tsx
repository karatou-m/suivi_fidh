"use client";

import { startTransition, useActionState } from "react";
import type { Etat } from "@/app/actions";
import { Avis } from "./ui";

/** Formulaire relié à une action serveur : message de retour et envoi unique. */
export function Formulaire({
  action, bouton, children, className = "grid gap-4",
}: {
  action: (etat: Etat, donnees: FormData) => Promise<Etat>;
  bouton: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  return (
    <form
      className={className}
      // onSubmit plutôt que action : React viderait sinon les champs après une erreur.
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
    >
      {children}
      {etat.erreur && <Avis ton="brique">{etat.erreur}</Avis>}
      {etat.succes && !enCours && <Avis>{etat.succes}</Avis>}
      <button className="bouton w-full sm:w-auto sm:justify-self-start" disabled={enCours}>
        {enCours ? "Enregistrement…" : bouton}
      </button>
    </form>
  );
}
