"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Passage, StatutSourate } from "@/lib/types";

export type Etat = { erreur?: string; succes?: string };

type ErreurBase = { code?: string; message: string } | null;

/** P0001 : message rédigé en français par la base. Le reste ne s'affiche pas tel quel. */
function messageErreur(erreur: NonNullable<ErreurBase>): string {
  if (erreur.code === "P0001") return erreur.message;
  console.error(erreur);
  return "L’enregistrement a échoué. Vérifiez les valeurs saisies et votre connexion, puis réessayez.";
}

async function clientConnecte() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/connexion");
  return { supabase, userId: data.claims.sub };
}

function entier(f: FormData, nom: string, min: number, max: number): number {
  const brut = String(f.get(nom) ?? "").trim();
  const n = Number(brut);
  if (brut === "" || !Number.isInteger(n) || n < min || n > max)
    throw new RangeError(`Valeur attendue entre ${min} et ${max}.`);
  return n;
}
const texte = (f: FormData, nom: string) => String(f.get(nom) ?? "").trim();

export async function enregistrerSeance(_: Etat, f: FormData): Promise<Etat> {
  const { supabase } = await clientConnecte();
  let args;
  try {
    args = {
      p_date: texte(f, "date"),
      p_surah: entier(f, "sourate", 1, 114),
      p_start: entier(f, "debut", 1, 286),
      p_end: entier(f, "fin", 1, 286),
      p_type: texte(f, "type"),
      p_duration: entier(f, "duree", 1, 600),
      p_errors: entier(f, "erreurs", 0, 999),
      p_mastery: texte(f, "maitrise"),
      p_comments: texte(f, "commentaires").slice(0, 2000),
      p_tajwid_checked: f.has("tajwid"),
      p_tajwid_teacher: f.has("tajwid") && f.has("enseignant"),
    };
  } catch {
    return { erreur: "Vérifiez la durée, les erreurs et les versets saisis." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(args.p_date)) return { erreur: "Indiquez la date de la séance." };
  if (!["bon", "moyen", "a_retravailler"].includes(args.p_mastery))
    return { erreur: "Choisissez votre niveau de maîtrise." };
  if (!["hifdh", "murajaa"].includes(args.p_type)) return { erreur: "Choisissez le type de séance." };

  const { error } = await supabase.rpc("record_session", args);
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  redirect("/planning?enregistre=1");
}

export async function modifierSeance(id: string, _: Etat, f: FormData): Promise<Etat> {
  const { supabase } = await clientConnecte();
  let valeurs;
  try {
    valeurs = {
      duration_minutes: entier(f, "duree", 1, 600),
      errors: entier(f, "erreurs", 0, 999),
      comments: texte(f, "commentaires").slice(0, 2000),
      tajwid_checked: f.has("tajwid"),
      tajwid_teacher_validated: f.has("tajwid") && f.has("enseignant"),
    };
  } catch {
    return { erreur: "Vérifiez la durée et le nombre d’erreurs." };
  }
  const { error } = await supabase.from("sessions").update(valeurs).eq("id", id);
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  return { succes: "Séance mise à jour." };
}

export async function supprimerSeance(id: string): Promise<Etat> {
  const { supabase } = await clientConnecte();
  const { error } = await supabase.rpc("delete_session", { p_id: id });
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  redirect("/seances?supprimee=1");
}

export async function marquerVersets(passages: Passage[], statut: StatutSourate): Promise<Etat> {
  const { supabase } = await clientConnecte();
  for (const p of passages) {
    const { error } = await supabase.rpc("set_verse_status", {
      p_surah: p.surah_id, p_start: p.verse_start, p_end: p.verse_end, p_status: statut,
    });
    if (error) return { erreur: messageErreur(error) };
  }
  revalidatePath("/", "layout");
  return { succes: "Versets mis à jour." };
}

export async function validerMaitrise(
  passages: Passage[],
  par: "apprenant" | "enseignant" | null,
): Promise<Etat> {
  const { supabase } = await clientConnecte();
  for (const p of passages) {
    const { error } = await supabase.rpc("validate_mastery", {
      p_surah: p.surah_id, p_start: p.verse_start, p_end: p.verse_end, p_by: par,
    });
    if (error) return { erreur: messageErreur(error) };
  }
  revalidatePath("/", "layout");
  return { succes: par ? "Maîtrise validée." : "Validation retirée." };
}

export async function programmerSourate(id: number): Promise<Etat> {
  const { supabase } = await clientConnecte();
  const { error } = await supabase.rpc("rebuild_program", { p_surah: id });
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  redirect("/planning");
}

export async function confirmerAcquis(_: Etat, f: FormData): Promise<Etat> {
  const { supabase } = await clientConnecte();
  const a = Number(f.get("de"));
  const b = Number(f.get("a"));
  if (![a, b].every((n) => Number.isInteger(n) && n >= 1 && n <= 114))
    return { erreur: "Choisissez deux sourates." };
  const { error } = await supabase.rpc("confirm_known_surahs", {
    p_from: Math.min(a, b), p_to: Math.max(a, b),
  });
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  return { succes: "Sourates mémorisées confirmées." };
}

export async function modifierProfil(_: Etat, f: FormData): Promise<Etat> {
  const { supabase, userId } = await clientConnecte();
  let valeurs;
  try {
    valeurs = {
      display_name: texte(f, "nom").slice(0, 80),
      level: texte(f, "niveau"),
      level_notes: texte(f, "notes").slice(0, 500),
      known_with_tajwid: f.has("acquis_tajwid"),
      direction: texte(f, "sens"),
      murajaa_minutes: entier(f, "min_murajaa", 0, 600),
      hifdh_minutes: entier(f, "min_hifdh", 0, 600),
      tajwid_minutes: entier(f, "min_tajwid", 0, 600),
      new_verses_per_day: entier(f, "nouveaux", 1, 50),
      murajaa_verses_per_day: entier(f, "revises", 0, 1000),
      required_mastery: texte(f, "exigence"),
      timezone: texte(f, "fuseau"),
    };
    new Intl.DateTimeFormat("fr-FR", { timeZone: valeurs.timezone });
  } catch {
    return { erreur: "Vérifiez les durées, les nombres de versets et le fuseau horaire." };
  }
  const { data: avant } = await supabase
    .from("profiles").select("new_verses_per_day").eq("user_id", userId).maybeSingle();
  const { error } = await supabase.from("profiles").update(valeurs).eq("user_id", userId);
  if (error) return { erreur: messageErreur(error) };
  if (avant && avant.new_verses_per_day !== valeurs.new_verses_per_day) {
    const { error: e } = await supabase.rpc("rebuild_program");
    if (e) return { erreur: messageErreur(e) };
  }
  revalidatePath("/", "layout");
  return { succes: "Profil enregistré." };
}

export async function deconnexion() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/connexion");
}
