import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { configSupabase } from "./env";

export async function createClient() {
  const magasin = await cookies();
  const { url, cle } = configSupabase();
  return createServerClient(url, cle, {
    cookies: {
      getAll: () => magasin.getAll(),
      setAll(liste) {
        try {
          for (const { name, value, options } of liste) magasin.set(name, value, options);
        } catch {
          // Pendant l'affichage d'une page, les cookies sont renouvelés par src/proxy.ts.
        }
      },
    },
  });
}
