"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aujourdhui } from "@/lib/dates";
import { versetsAcquis } from "@/lib/depart";
import { chargerVersets, lireProfil } from "@/lib/donnees";
import { souratesDeclarees, souratesEntieres } from "@/lib/plan";
import { SOURATES } from "@/lib/sourates";
import { createClient } from "@/lib/supabase/server";
import type { Passage, StatutSourate } from "@/lib/types";

export type Etat = { erreur?: string; succes?: string };

type Base = Awaited<ReturnType<typeof createClient>>;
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

/**
 * Retire du programme les sourates déclarées acquises : elles ne sont plus à
 * apprendre ni à évaluer, seulement à réviser. La base ajoute ensuite la
 * prochaine sourate si le programme est vide.
 */
async function actualiserProgramme(supabase: Base): Promise<ErreurBase> {
  const declarees = souratesDeclarees(await chargerVersets());
  if (declarees.length) {
    const { error } = await supabase.from("program_items").delete().in("surah_id", declarees);
    if (error) return error;
  }
  return (await supabase.rpc("refresh_program", { p_date: aujourdhui((await lireProfil()).timezone) })).error;
}

export async function marquerVersets(passages: Passage[], statut: StatutSourate): Promise<Etat> {
  const { supabase } = await clientConnecte();
  for (const p of passages) {
    const { error } = await supabase.rpc("set_verse_status", {
      p_surah: p.surah_id, p_start: p.verse_start, p_end: p.verse_end, p_status: statut,
    });
    if (error) return { erreur: messageErreur(error) };
  }
  const erreur = await actualiserProgramme(supabase);
  if (erreur) return { erreur: messageErreur(erreur) };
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

/** Déclare des versets acquis avant l'application, sans toucher à ceux déjà suivis. */
async function ajouterAcquis(supabase: Base, versets: ReturnType<typeof versetsAcquis>): Promise<ErreurBase> {
  for (let i = 0; i < versets.length; i += 1000) {
    const { error } = await supabase.from("verse_progress")
      .upsert(versets.slice(i, i + 1000), { onConflict: "user_id,surah_id,verse_number", ignoreDuplicates: true });
    if (error) return error;
  }
  return null;
}

function souratesCochees(f: FormData): Set<number> {
  const ids = f.getAll("connues").map(Number);
  if (!ids.every((n) => Number.isInteger(n) && n >= 1 && n <= 114)) throw new RangeError("Sourate inconnue.");
  return new Set(ids);
}

/**
 * Première connexion. Le profil n'est marqué comme confirmé qu'à la fin : si une
 * étape échoue, l'écran reste affiché et un nouvel envoi repart proprement.
 */
export async function demarrer(_: Etat, f: FormData): Promise<Etat> {
  const { supabase, userId } = await clientConnecte();
  const { data: profil, error: lecture } = await supabase
    .from("profiles").select("known_confirmed_on").eq("user_id", userId).single();
  if (lecture) return { erreur: messageErreur(lecture) };
  if (profil.known_confirmed_on) redirect("/");

  let connues: Set<number>, depart: number | null, verset: number, reglages;
  try {
    connues = souratesCochees(f);
    depart = connues.size === 114 ? null : entier(f, "depart", 1, 114);
    verset = depart ? entier(f, "verset", 1, SOURATES[depart - 1].versets) : 1;
    reglages = {
      display_name: texte(f, "nom").slice(0, 80),
      level: texte(f, "niveau"),
      level_notes: "",
      known_with_tajwid: false,
      direction: texte(f, "sens"),
      new_verses_per_day: entier(f, "nouveaux", 1, 50),
      timezone: texte(f, "fuseau"),
    };
    new Intl.DateTimeFormat("fr-FR", { timeZone: reglages.timezone });
  } catch {
    return { erreur: "Vérifiez la sourate de départ et le nombre de versets par jour." };
  }
  if (depart && connues.has(depart)) return { erreur: "La sourate de départ est cochée comme déjà mémorisée." };

  const versets = [...connues].flatMap((id) => versetsAcquis(id));
  if (depart) versets.push(...versetsAcquis(depart, verset - 1));

  const erreur =
    (await supabase.from("profiles").update(reglages).eq("user_id", userId)).error ??
    (await supabase.from("verse_progress").delete().eq("source", "initial").is("last_session_id", null)).error ??
    (await ajouterAcquis(supabase, versets)) ??
    // Remplace le programme créé avec le compte.
    (depart
      ? (await supabase.rpc("rebuild_program", { p_surah: depart })).error
      : (await supabase.from("program_items").delete().is("done_on", null)).error) ??
    (await supabase.from("profiles").update({ known_confirmed_on: aujourdhui(reglages.timezone) }).eq("user_id", userId)).error;
  if (erreur) return { erreur: messageErreur(erreur) };
  revalidatePath("/", "layout");
  redirect("/");
}

/** Corrige les acquis : seuls des versets déclarés au départ peuvent être retirés. */
export async function corrigerAcquis(_: Etat, f: FormData): Promise<Etat> {
  const { supabase } = await clientConnecte();
  let choisies: Set<number>;
  try {
    choisies = souratesCochees(f);
  } catch {
    return { erreur: "Sourate inconnue." };
  }
  const entieres = async () => new Set(souratesEntieres(await chargerVersets()));
  const avant = await entieres();
  const retirees = [...avant].filter((id) => !choisies.has(id));
  const ajoutees = [...choisies].filter((id) => !avant.has(id));

  const erreur =
    (retirees.length
      ? (await supabase.from("verse_progress").delete().eq("source", "initial").is("last_session_id", null).in("surah_id", retirees)).error
      : null) ??
    (await ajouterAcquis(supabase, ajoutees.flatMap((id) => versetsAcquis(id)))) ??
    (await actualiserProgramme(supabase));
  if (erreur) return { erreur: messageErreur(erreur) };
  const { data: suivante, error: lecture } = await supabase.from("program_items")
    .select("surah_id").is("done_on", null).order("position").limit(1).maybeSingle();
  if (lecture) return { erreur: messageErreur(lecture) };
  const apres = await entieres();
  const noms = (ids: number[]) => ids.map((id) => SOURATES[id - 1].nom).join(", ");
  const gardees = retirees.filter((id) => apres.has(id));
  const inachevees = ajoutees.filter((id) => !apres.has(id));
  revalidatePath("/", "layout");
  return {
    succes: [
      "Sourates mises à jour.",
      gardees.length > 0 && `Conservées, car travaillées depuis : ${noms(gardees)}.`,
      inachevees.length > 0 && `En cours d’apprentissage : ${noms(inachevees)}.`,
      gardees.length + inachevees.length > 0 && "Leur statut se change dans leur page.",
      suivante && `À apprendre maintenant : ${SOURATES[suivante.surah_id - 1].nom} (${suivante.surah_id}).`,
    ].filter(Boolean).join(" "),
  };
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
