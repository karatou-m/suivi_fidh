import { describe, expect, test } from "vitest";
import { versCsv } from "@/lib/csv";
import { ajouterJours, aujourdhui, lundi } from "@/lib/dates";
import { bilanSourates, construirePlan, nouveauDuJour, revisionsDues, roulement, souratesDeclarees } from "@/lib/plan";
import { sourateSuivante, versetsAcquis } from "@/lib/depart";
import { SOURATES } from "@/lib/sourates";
import { parSemaine } from "@/lib/stats";
import type { Etape, Profil, Revision, Seance, Verset } from "@/lib/types";

const J = "2026-12-25";
const profil = {
  direction: "desc", required_mastery: "moyen", murajaa_verses_per_day: 40,
} as Profil;

const verset = (surah_id: number, verse_number: number, x: Partial<Verset> = {}): Verset => ({
  surah_id, verse_number, status: "memorise", memorized_on: null, last_mastery: null,
  last_reviewed_on: null, mastery_validated_on: null, mastery_validated_by: null, ...x,
});
const sourateEntiere = (id: number, x: Partial<Verset> = {}) =>
  Array.from({ length: SOURATES[id - 1].versets }, (_, i) => verset(id, i + 1, x));
const revision = (x: Partial<Revision>): Revision => ({
  id: "r", surah_id: 82, verse_start: 1, verse_end: 3, interval_days: 1, due_date: J,
  reason: "nouveau", status: "a_faire", closed_on: null, ...x,
});
const seance = (x: Partial<Seance>): Seance => ({
  id: "s", date: J, surah_id: 82, verse_start: 1, verse_end: 3, type: "hifdh", duration_minutes: 15,
  errors: 0, mastery: "bon", comments: "", tajwid_checked: false, tajwid_teacher_validated: false,
  created_at: "", ...x,
});
const programme: Etape[] = [[1, 3], [4, 6], [7, 9], [10, 12], [13, 15], [16, 19], [1, 19]].map(([a, b], i) => ({
  id: String(i), position: i + 1, surah_id: 82, verse_start: a, verse_end: b,
  kind: i === 6 ? "evaluation" : "hifdh", done_on: null,
}));

describe("dates", () => {
  test("le jour suit le fuseau de l'utilisateur", () => {
    const tard = new Date("2026-12-25T23:30:00Z");
    expect(aujourdhui("Europe/Paris", tard)).toBe("2026-12-26");
    expect(aujourdhui("America/New_York", tard)).toBe("2026-12-25");
  });
  test("changement d'année et lundi", () => {
    expect(ajouterJours("2026-12-25", 30)).toBe("2027-01-24");
    expect(lundi("2026-12-27")).toBe("2026-12-21");
    expect(lundi("2026-12-21")).toBe("2026-12-21");
  });
});

describe("révisions dues", () => {
  test("un passage en retard n'apparaît qu'une fois", () => {
    const dues = revisionsDues([
      revision({ id: "a", interval_days: 1, due_date: "2026-12-22" }),
      revision({ id: "b", interval_days: 2, due_date: "2026-12-23" }),
      revision({ id: "c", interval_days: 7, due_date: "2026-12-28" }),
    ], J);
    expect(dues.map((r) => r.id)).toEqual(["b"]);
    expect(dues[0].retard).toBe(true);
  });
  test("les passages à retravailler passent en premier", () => {
    const dues = revisionsDues([
      revision({ id: "a" }),
      revision({ id: "b", verse_start: 4, verse_end: 6, reason: "a_retravailler" }),
    ], J);
    expect(dues[0].id).toBe("b");
  });
});

describe("roulement des sourates acquises", () => {
  const acquis = SOURATES.filter((s) => s.id >= 83).flatMap((s) => sourateEntiere(s.id));
  test("remplit l'objectif, dans le sens choisi", () => {
    const blocs = roulement(acquis, [], "desc", 40, J);
    expect(blocs[0]).toMatchObject({ surah_id: 114, verse_start: 1, verse_end: 6 });
    const total = blocs.reduce((n, b) => n + b.verse_end - b.verse_start + 1, 0);
    expect(total).toBeGreaterThanOrEqual(40);
    expect(total).toBeLessThan(60);
  });
  test("le plus ancien d'abord, et un cycle actif est exclu", () => {
    const versets = [...sourateEntiere(114, { last_reviewed_on: "2026-12-24" }),
      ...sourateEntiere(113, { last_reviewed_on: "2026-12-01" }), ...sourateEntiere(112)];
    expect(roulement(versets, [], "desc", 100, J).map((b) => b.surah_id)).toEqual([112, 113, 114]);
    const enCycle = [revision({ surah_id: 113, verse_start: 1, verse_end: 5, due_date: "2027-01-01" })];
    expect(roulement(versets, enCycle, "desc", 100, J).map((b) => b.surah_id)).toEqual([112, 114]);
  });
  test("la liste reste stable quand on coche les passages du jour", () => {
    const plan = (versets: Verset[], seancesDuJour: Seance[]) =>
      construirePlan({ jour: J, profil, versets, revisions: [], programme, seancesDuJour }).roulement;
    const avant = plan(acquis, []);
    const fait = avant[0];
    const apres = plan(
      acquis.map((v) => (v.surah_id === fait.surah_id ? { ...v, last_reviewed_on: J } : v)),
      [seance({ ...fait, type: "murajaa" })],
    );
    expect(apres).toEqual(avant.slice(1));
  });
});

describe("nouveaux versets", () => {
  test("premier jour : Al-Infitar, versets 1 à 3", () => {
    const n = nouveauDuJour(profil, programme, [], [], J);
    expect(n).toMatchObject({ etat: "a_faire", etape: { surah_id: 82, verse_start: 1, verse_end: 3 } });
  });
  const jour1Fait = programme.map((e, i) => (i === 0 ? { ...e, done_on: "2026-12-24" } : e));
  test("rien de nouveau si un passage précédent est à retravailler", () => {
    const versets = [1, 2, 3].map((n) => verset(82, n, { status: "a_consolider", last_mastery: "a_retravailler" }));
    expect(nouveauDuJour(profil, jour1Fait, versets, [], J)).toMatchObject({
      etat: "consolider", passages: [{ surah_id: 82, verse_start: 1, verse_end: 3 }],
    });
  });
  test("« moyen » suffit par défaut, pas avec l'exigence « bon »", () => {
    const versets = [1, 2, 3].map((n) => verset(82, n, { status: "a_consolider", last_mastery: "moyen" }));
    expect(nouveauDuJour(profil, jour1Fait, versets, [], J).etat).toBe("a_faire");
    expect(nouveauDuJour({ ...profil, required_mastery: "bon" }, jour1Fait, versets, [], J).etat).toBe("consolider");
  });
  test("une seule étape par jour", () => {
    const fait = programme.map((e, i) => (i === 0 ? { ...e, done_on: J } : e));
    expect(nouveauDuJour(profil, fait, [], [], J).etat).toBe("fait");
  });
});

test("statut des sourates", () => {
  const b = bilanSourates([
    ...sourateEntiere(114), ...sourateEntiere(113, { status: "a_consolider" }), verset(82, 1),
  ]);
  expect([b[113].statut, b[112].statut, b[81].statut, b[0].statut]).toEqual([
    "memorise", "a_consolider", "en_cours", "non_commence",
  ]);
});

test("minutes par semaine", () => {
  const s = parSemaine([seance({}), seance({ type: "murajaa", date: "2026-12-14", duration_minutes: 25 })], J, 2);
  expect(s).toEqual([
    { debut: "2026-12-14", hifdh: 0, murajaa: 25, seances: 1 },
    { debut: "2026-12-21", hifdh: 15, murajaa: 0, seances: 1 },
  ]);
});

test("CSV : accents, séparateurs et formules neutralisées", () => {
  expect(versCsv(["a", "b"], [["é;\"x\"", "=1+1"], [3, true]])).toBe(
    "\uFEFFa;b\r\n\"é;\"\"x\"\"\";'=1+1\r\n3;oui\r\n",
  );
});

describe("point de départ", () => {
  test("première sourate non acquise, selon le sens", () => {
    expect(sourateSuivante(new Set(), "desc")).toBe(114);
    expect(sourateSuivante(new Set(), "asc")).toBe(1);
    expect(sourateSuivante(new Set([114, 113, 36]), "desc")).toBe(112);
    expect(sourateSuivante(new Set(SOURATES.map((s) => s.id)), "desc")).toBeUndefined();
  });
  test("versets acquis : sourate entière ou début seulement", () => {
    expect(versetsAcquis(114)).toHaveLength(6);
    expect(versetsAcquis(18, 10).map((v) => v.verse_number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(versetsAcquis(18, 0)).toEqual([]);
  });
});

test("sourates déclarées : entières et jamais travaillées en séance", () => {
  expect(souratesDeclarees([
    ...sourateEntiere(114),
    ...sourateEntiere(113, { last_mastery: "bon" }),
    ...sourateEntiere(112).slice(1),
  ])).toEqual([114]);
});
