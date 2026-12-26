/**
 * Règles métier vérifiées sur une vraie base Supabase locale (npx supabase start).
 * Variables : SUPABASE_TEST_URL, SUPABASE_TEST_PUBLISHABLE_KEY, SUPABASE_TEST_SECRET_KEY.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import type { Etape, Revision, Verset } from "@/lib/types";

const url = process.env.SUPABASE_TEST_URL ?? "";
const publique = process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? "";
const secrete = process.env.SUPABASE_TEST_SECRET_KEY ?? "";
const J = aujourdhui("Europe/Paris");
const options = { auth: { persistSession: false } };

describe.skipIf(!url)("base Supabase", () => {
  const admin = createClient(url || "http://localhost", secrete || "x", options);
  const comptes: string[] = [];
  let db: SupabaseClient;

  async function compte() {
    const email = `test-${crypto.randomUUID()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: "motdepasse-test", email_confirm: true });
    if (error) throw error;
    comptes.push(data.user.id);
    const client = createClient(url, publique, options);
    const { error: e } = await client.auth.signInWithPassword({ email, password: "motdepasse-test" });
    if (e) throw e;
    return client;
  }
  async function rpc(nom: string, args: object = {}, client = db) {
    const { data, error } = await client.rpc(nom, args);
    if (error) throw new Error(error.message);
    return data;
  }
  const seance = (date: string, debut: number, fin: number, type: string, mastery: string, surah = 82) =>
    rpc("record_session", {
      p_date: date, p_surah: surah, p_start: debut, p_end: fin, p_type: type,
      p_duration: 15, p_errors: 1, p_mastery: mastery,
    });
  async function lire<T>(table: string, filtre: Record<string, unknown> = {}) {
    const { data, error } = await db.from(table).select("*").match(filtre);
    if (error) throw error;
    return data as T[];
  }
  const aFaire = async () =>
    (await lire<Revision>("reviews", { status: "a_faire" })).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const programme = async () =>
    (await lire<Etape>("program_items")).sort((a, b) => a.position - b.position);

  beforeEach(async () => { db = await compte(); });
  afterAll(async () => { await Promise.all(comptes.map((id) => admin.auth.admin.deleteUser(id))); });

  test("nouveau compte : profil et première semaine préconfigurés", async () => {
    const [profil] = await lire<Record<string, unknown>>("profiles");
    expect(profil).toMatchObject({
      direction: "desc", known_from: 83, known_to: 114, known_confirmed_on: null,
      murajaa_minutes: 25, hifdh_minutes: 15, tajwid_minutes: 5,
    });
    expect((await programme()).map((e) => [e.surah_id, e.verse_start, e.verse_end, e.kind])).toEqual([
      [82, 1, 3, "hifdh"], [82, 4, 6, "hifdh"], [82, 7, 9, "hifdh"], [82, 10, 12, "hifdh"],
      [82, 13, 15, "hifdh"], [82, 16, 19, "hifdh"], [82, 1, 19, "evaluation"],
    ]);
  });

  test("confirmation des sourates 83 à 114, puis correction", async () => {
    await rpc("confirm_known_surahs", { p_from: 83, p_to: 114 });
    const versets = await lire<Verset>("verse_progress");
    expect(new Set(versets.map((v) => v.surah_id)).size).toBe(32);
    await rpc("confirm_known_surahs", { p_from: 85, p_to: 114 });
    expect(await lire("verse_progress", { surah_id: 83 })).toHaveLength(0);
  });

  test("nouveau Hifdh : révisions à J+1, 2, 4, 7, 15 et 30, étape suivante ouverte", async () => {
    await seance(J, 1, 3, "hifdh", "bon");
    expect((await aFaire()).map((r) => r.due_date)).toEqual([1, 2, 4, 7, 15, 30].map((n) => ajouterJours(J, n)));
    const p = await programme();
    expect(p[0].done_on).toBe(J);
    expect(p[1].done_on).toBeNull();
    expect((await lire<Verset>("verse_progress"))[0]).toMatchObject({ status: "memorise", mastery_validated_on: null });
  });

  test("« à retravailler » : étape non validée, puis validée après reprise", async () => {
    await seance(ajouterJours(J, -1), 1, 3, "hifdh", "a_retravailler");
    expect((await programme())[0].done_on).toBeNull();
    expect((await lire<Verset>("verse_progress"))[0].status).toBe("en_cours");
    await seance(J, 1, 3, "hifdh", "bon");
    expect((await programme())[0].done_on).toBe(J);
    expect(await aFaire()).toHaveLength(6);
  });

  test("révision réussie : l'échéance est close, la suite est conservée", async () => {
    await seance(ajouterJours(J, -2), 1, 3, "hifdh", "bon");
    await seance(J, 1, 3, "murajaa", "bon");
    expect((await aFaire()).map((r) => r.interval_days)).toEqual([4, 7, 15, 30]);
  });

  test("révision ratée : le cycle repart à J+1 et la validation est retirée", async () => {
    await seance(ajouterJours(J, -7), 1, 3, "hifdh", "bon");
    await rpc("validate_mastery", { p_surah: 82, p_start: 1, p_end: 3, p_by: "enseignant" });
    expect((await lire<Verset>("verse_progress"))[0].mastery_validated_by).toBe("enseignant");
    await seance(J, 1, 3, "murajaa", "a_retravailler");
    const r = await aFaire();
    expect(r.map((x) => x.due_date)).toEqual([1, 2, 4, 7, 15, 30].map((n) => ajouterJours(J, n)));
    expect(r.every((x) => x.reason === "a_retravailler")).toBe(true);
    expect((await lire<Verset>("verse_progress"))[0]).toMatchObject({ status: "a_consolider", mastery_validated_by: null });
  });

  test("semaine complète, évaluation, puis passage à At-Takwir (81)", async () => {
    await rpc("confirm_known_surahs", { p_from: 83, p_to: 114 });
    const etapes = [[1, 3], [4, 6], [7, 9], [10, 12], [13, 15], [16, 19]];
    for (const [i, [a, b]] of etapes.entries()) await seance(ajouterJours(J, i - 6), a, b, "hifdh", "moyen");
    expect((await programme()).filter((e) => !e.done_on)).toHaveLength(1);
    await seance(J, 1, 19, "murajaa", "a_retravailler");
    expect((await programme()).filter((e) => !e.done_on)).toHaveLength(1);
    await seance(J, 1, 19, "murajaa", "bon");
    const suite = (await programme()).filter((e) => !e.done_on);
    expect(suite[0]).toMatchObject({ surah_id: 81, verse_start: 1, verse_end: 3, kind: "hifdh" });
    // At-Takwir : 29 versets, sans trou, avec une évaluation toutes les 6 étapes.
    const hifdh = suite.filter((e) => e.kind === "hifdh");
    expect(hifdh.flatMap((e) => Array.from({ length: e.verse_end - e.verse_start + 1 }, (_, k) => e.verse_start + k)))
      .toEqual(Array.from({ length: 29 }, (_, k) => k + 1));
    expect(suite.filter((e) => e.kind === "evaluation").map((e) => [e.verse_start, e.verse_end])).toEqual([[1, 18], [19, 29]]);
  });

  test("exigence « bon » : « moyen » ne valide pas l'étape", async () => {
    await db.from("profiles").update({ required_mastery: "bon" }).neq("direction", "x");
    await seance(J, 1, 3, "hifdh", "moyen");
    expect((await programme())[0].done_on).toBeNull();
  });

  test("changer de rythme reconstruit la suite sans toucher à l'acquis", async () => {
    await seance(J, 1, 3, "hifdh", "bon");
    await db.from("profiles").update({ new_verses_per_day: 5 }).neq("direction", "x");
    await rpc("rebuild_program");
    expect((await programme()).map((e) => [e.verse_start, e.verse_end, e.kind])).toEqual([
      [1, 3, "hifdh"], [4, 8, "hifdh"], [9, 13, "hifdh"], [14, 19, "hifdh"], [4, 19, "evaluation"],
    ]);
  });

  test("supprimer une séance annule tous ses effets", async () => {
    await seance(ajouterJours(J, -1), 1, 3, "hifdh", "bon");
    const etat = async () => ({
      versets: (await lire<Verset>("verse_progress")).sort((a, b) => a.verse_number - b.verse_number),
      revisions: (await aFaire()).map((r) => r.id),
      programme: (await programme()).map((e) => e.done_on),
    });
    const avant = await etat();
    const id = await seance(J, 1, 6, "murajaa", "a_retravailler");
    expect(await etat()).not.toEqual(avant);
    await rpc("delete_session", { p_id: id });
    expect(await etat()).toEqual(avant);
  });

  test("suppression refusée si une séance plus récente porte sur les mêmes versets", async () => {
    const id = await seance(ajouterJours(J, -1), 1, 3, "hifdh", "bon");
    await seance(J, 1, 3, "murajaa", "bon");
    await expect(rpc("delete_session", { p_id: id })).rejects.toThrow(/plus récente/);
  });

  test("saisies impossibles refusées", async () => {
    await expect(seance(J, 1, 20, "hifdh", "bon")).rejects.toThrow(/19 versets/);
    await expect(seance(ajouterJours(J, 1), 1, 3, "hifdh", "bon")).rejects.toThrow(/futur/);
    await expect(seance(J, 1, 3, "hifdh", "bon", 115)).rejects.toThrow(/inconnue/);
    await expect(rpc("validate_mastery", { p_surah: 82, p_start: 1, p_end: 3, p_by: "apprenant" })).rejects.toThrow(/mémorisé/);
  });

  test("un autre compte et un visiteur ne voient ni ne modifient rien", async () => {
    const id = await seance(J, 1, 3, "hifdh", "bon");
    const autre = await compte();
    expect((await autre.from("sessions").select("*")).data).toEqual([]);
    await expect(rpc("delete_session", { p_id: id }, autre)).rejects.toThrow(/introuvable/);
    const { data: moi } = await db.auth.getUser();
    const pirate = await autre.from("verse_progress")
      .insert({ user_id: moi.user!.id, surah_id: 1, verse_number: 1, status: "memorise" });
    expect(pirate.error).not.toBeNull();
    const visiteur = createClient(url, publique, options);
    expect((await visiteur.from("sessions").select("*")).error).not.toBeNull();
    expect((await visiteur.rpc("record_session", {})).error).not.toBeNull();
  });

  test("l'évaluation d'une séance passée n'est pas modifiable directement", async () => {
    const id = await seance(J, 1, 3, "hifdh", "moyen");
    expect((await db.from("sessions").update({ mastery: "bon" }).eq("id", id)).error).not.toBeNull();
    expect((await db.from("sessions").update({ comments: "ok" }).eq("id", id)).error).toBeNull();
  });
});
