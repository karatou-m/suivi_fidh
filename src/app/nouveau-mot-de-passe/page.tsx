import type { Metadata } from "next";
import { changerMotDePasse } from "@/app/connexion/actions";
import { Formulaire } from "@/components/formulaire";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default function PageMotDePasse() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-5 py-10">
      <h1 className="text-2xl font-semibold text-sapin">Nouveau mot de passe</h1>
      <section className="page-carnet">
        <Formulaire action={changerMotDePasse} bouton="Enregistrer">
          <label className="grid gap-1 text-sm font-medium">
            Mot de passe (8 caractères au moins)
            <input className="champ" type="password" name="motdepasse" minLength={8} autoComplete="new-password" required />
          </label>
        </Formulaire>
      </section>
    </main>
  );
}
