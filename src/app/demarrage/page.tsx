import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { deconnexion } from "@/app/actions";
import { FormulaireDepart } from "@/components/formulaire-depart";
import { Titre } from "@/components/ui";
import { lireProfil } from "@/lib/donnees";

export const metadata: Metadata = { title: "Votre point de départ" };

/** Première connexion : les acquis et la sourate de départ, avant tout programme. */
export default async function PageDemarrage() {
  const profil = await lireProfil();
  if (profil.known_confirmed_on) redirect("/");
  return (
    <main className="mx-auto max-w-3xl px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <Titre sous="Votre programme et vos révisions partiront de ces réponses. Tout reste modifiable ensuite.">Votre point de départ</Titre>
      <FormulaireDepart profil={profil} />
      <form action={deconnexion} className="mt-6"><button className="lien py-2 text-sm">Se déconnecter</button></form>
    </main>
  );
}
