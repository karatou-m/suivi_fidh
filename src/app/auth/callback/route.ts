import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Retour des liens reçus par e-mail (confirmation du compte, mot de passe oublié). */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const oubli = request.nextUrl.searchParams.get("suite") === "mot-de-passe";
      return NextResponse.redirect(new URL(oubli ? "/nouveau-mot-de-passe" : "/", request.url));
    }
  }
  // Lien ouvert dans un autre navigateur : l'adresse est confirmée, il reste à se connecter.
  return NextResponse.redirect(new URL("/connexion?lien=1", request.url));
}
