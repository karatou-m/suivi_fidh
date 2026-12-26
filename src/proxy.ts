import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configSupabase } from "@/lib/supabase/env";

/** Renouvelle la session et renvoie vers la connexion si personne n'est identifié. */
export async function proxy(request: NextRequest) {
  let reponse = NextResponse.next({ request });
  const { url, cle } = configSupabase();
  const supabase = createServerClient(url, cle, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(liste, entetes) {
        for (const { name, value } of liste) request.cookies.set(name, value);
        reponse = NextResponse.next({ request });
        for (const { name, value, options } of liste) reponse.cookies.set(name, value, options);
        for (const [nom, valeur] of Object.entries(entetes ?? {})) reponse.headers.set(nom, valeur);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const chemin = request.nextUrl.pathname;
  const publique = chemin.startsWith("/connexion") || chemin.startsWith("/auth/");
  if (!data?.claims && !publique) {
    const redirection = NextResponse.redirect(new URL("/connexion", request.url));
    for (const c of reponse.cookies.getAll()) redirection.cookies.set(c);
    return redirection;
  }
  return reponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|icones/|sw\\.js|hors-ligne\\.html|manifest\\.webmanifest|favicon\\.ico).*)",
  ],
};
