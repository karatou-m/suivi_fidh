"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Etat } from "@/app/actions";
import { createClient } from "@/lib/supabase/server";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Adresse e-mail ou mot de passe incorrect.",
  email_not_confirmed: "Confirmez d’abord votre adresse avec le lien reçu par e-mail.",
  signup_disabled: "Les inscriptions sont fermées sur cette application.",
  weak_password: "Mot de passe trop faible : choisissez-en un plus long.",
  user_already_exists: "Un compte existe déjà avec cette adresse.",
  over_email_send_rate_limit: "Trop d’e-mails envoyés. Réessayez dans une heure.",
  same_password: "Choisissez un mot de passe différent de l’ancien.",
};
const message = (code?: string) =>
  MESSAGES[code ?? ""] ?? "L’opération a échoué. Réessayez dans quelques instants.";

async function origine() {
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

export async function identifier(_: Etat, f: FormData): Promise<Etat> {
  const supabase = await createClient();
  const email = String(f.get("email") ?? "").trim();
  const password = String(f.get("motdepasse") ?? "");
  const mode = f.get("mode");
  if (!email) return { erreur: "Indiquez votre adresse e-mail." };

  if (mode === "oubli") {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${await origine()}/auth/callback?suite=mot-de-passe`,
    });
    if (error) return { erreur: message(error.code) };
    return { succes: "Si un compte existe, un lien vient d’être envoyé. Ouvrez-le dans ce même navigateur." };
  }
  if (mode === "inscription") {
    if (password.length < 8) return { erreur: "Le mot de passe doit contenir au moins 8 caractères." };
    const { data, error } = await supabase.auth.signUp({
      email, password, options: { emailRedirectTo: `${await origine()}/auth/callback` },
    });
    if (error) return { erreur: message(error.code) };
    if (!data.session) return { succes: "Compte créé. Ouvrez le lien reçu par e-mail, puis connectez-vous." };
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { erreur: message(error.code) };
  }
  redirect("/");
}

export async function changerMotDePasse(_: Etat, f: FormData): Promise<Etat> {
  const password = String(f.get("motdepasse") ?? "");
  if (password.length < 8) return { erreur: "Le mot de passe doit contenir au moins 8 caractères." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { erreur: message(error.code) };
  redirect("/");
}
