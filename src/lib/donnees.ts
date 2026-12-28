import { redirect } from "next/navigation";
import { cache } from "react";
import { aujourdhui } from "./dates";
import { createClient } from "./supabase/server";
import type { Etape, Profil, Revision, Seance, Verset } from "./types";

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Supabase limite chaque réponse à 1 000 lignes : on lit toutes les pages. */
async function toutLire<T>(page: (de: number, a: number) => Page<T>): Promise<T[]> {
  const taille = 1000;
  const lignes: T[] = [];
  for (let de = 0; ; de += taille) {
    const { data, error } = await page(de, de + taille - 1);
    if (error) throw new Error(`Lecture impossible : ${error.message}`);
    lignes.push(...(data ?? []));
    if (!data || data.length < taille) return lignes;
  }
}

const COLONNES_SEANCE =
  "id,date,surah_id,verse_start,verse_end,type,duration_minutes,errors,mastery,comments,tajwid_checked,tajwid_teacher_validated,created_at";

export const lireProfil = cache(async (): Promise<Profil> => {
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims) redirect("/connexion");
  const { data, error } = await supabase.from("profiles").select("*").maybeSingle();
  if (error) throw new Error(`Lecture du profil impossible : ${error.message}`);
  if (!data) throw new Error("Profil introuvable : le script SQL a-t-il été exécuté avant la création du compte ?");
  return data as Profil;
});

export const jourCourant = cache(async () => aujourdhui((await lireProfil()).timezone));

/** Sans mémoire, pour relire après une modification. */
export async function chargerVersets(sourate?: number) {
  const supabase = await createClient();
  return toutLire<Verset>((de, a) => {
    let q = supabase
      .from("verse_progress")
      .select("surah_id,verse_number,status,memorized_on,last_mastery,last_reviewed_on,mastery_validated_on,mastery_validated_by");
    if (sourate) q = q.eq("surah_id", sourate);
    return q.order("surah_id").order("verse_number").range(de, a);
  });
}
export const lireVersets = cache(chargerVersets);

export const lireSeances = cache(async () => {
  const supabase = await createClient();
  return toutLire<Seance>((de, a) =>
    supabase
      .from("sessions")
      .select(COLONNES_SEANCE)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(de, a),
  );
});

export async function lireSeance(id: string): Promise<Seance | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("sessions").select(COLONNES_SEANCE).eq("id", id).maybeSingle();
  if (error) throw new Error(`Lecture impossible : ${error.message}`);
  return data as Seance | null;
}

export const lireRevisions = cache(async (seulementAFaire = true) => {
  const supabase = await createClient();
  return toutLire<Revision>((de, a) => {
    let q = supabase
      .from("reviews")
      .select("id,surah_id,verse_start,verse_end,interval_days,due_date,reason,status,closed_on");
    if (seulementAFaire) q = q.eq("status", "a_faire");
    return q.order("due_date").order("id").range(de, a);
  });
});

export const lireProgramme = cache(async () => {
  const supabase = await createClient();
  return toutLire<Etape>((de, a) =>
    supabase
      .from("program_items")
      .select("id,position,surah_id,verse_start,verse_end,kind,done_on")
      .order("position")
      .range(de, a),
  );
});
