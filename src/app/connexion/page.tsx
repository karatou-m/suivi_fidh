import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Avis } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { FormulaireConnexion } from "./formulaire-connexion";

export const metadata: Metadata = { title: "Connexion" };

export default async function PageConnexion({ searchParams }: { searchParams: Promise<{ lien?: string }> }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect("/");
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-5 py-10">
      <header>
        <h1 className="text-3xl font-semibold text-sapin">Suivi Hifdh</h1>
        <p className="mt-1 text-doux">Votre carnet de mémorisation et de révision.</p>
      </header>
      {(await searchParams).lien && (
        <Avis ton="ambre">Connectez-vous pour continuer. Si vous changiez de mot de passe, demandez un nouveau lien depuis ce navigateur.</Avis>
      )}
      <FormulaireConnexion />
    </main>
  );
}
