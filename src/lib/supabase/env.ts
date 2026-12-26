export function configSupabase(): { url: string; cle: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !cle)
    throw new Error(
      "Configuration absente : copiez .env.example en .env.local et renseignez l'adresse et la clé publique de votre projet Supabase.",
    );
  return { url, cle };
}
