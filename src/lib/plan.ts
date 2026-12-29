import { SOURATES } from "./sourates";
import type { Etape, Passage, Profil, Revision, Seance, StatutSourate, Verset } from "./types";

/** Les passages déjà mémorisés sont révisés par blocs fixes d'au plus 20 versets. */
const TAILLE_BLOC = 20;

export type RevisionDue = Revision & { retard: boolean };
export type BlocRoulement = Passage & { derniere: string | null };

export type Nouveau =
  | { etat: "termine" }
  | { etat: "fait"; etape: Etape }
  | { etat: "consolider"; etape: Etape; passages: Passage[] }
  | { etat: "a_faire"; etape: Etape; dejaTenteAujourdhui: boolean; reprise: boolean };

export type Plan = {
  revisions: RevisionDue[];
  roulement: BlocRoulement[];
  murajaaFaite: Seance[];
  nouveau: Nouveau;
};

const contient = (a: Passage, b: Passage) =>
  a.surah_id === b.surah_id && a.verse_start <= b.verse_start && a.verse_end >= b.verse_end;
const taille = (p: Passage) => p.verse_end - p.verse_start + 1;
const cle = (p: Passage) => `${p.surah_id}:${p.verse_start}-${p.verse_end}`;
const parVerset = (a: Verset, b: Verset) =>
  a.surah_id - b.surah_id || a.verse_number - b.verse_number;

export function maitriseSuffisante(v: Verset, exigence: Profil["required_mastery"]): boolean {
  return (
    v.status !== "en_cours" &&
    (v.last_mastery === null ||
      v.last_mastery === "bon" ||
      (v.last_mastery === "moyen" && exigence === "moyen"))
  );
}

/** Regroupe des versets consécutifs en passages. */
export function enPassages(versets: Verset[]): Passage[] {
  const passages: Passage[] = [];
  for (const v of [...versets].sort(parVerset)) {
    const p = passages.at(-1);
    if (p && p.surah_id === v.surah_id && p.verse_end === v.verse_number - 1)
      p.verse_end = v.verse_number;
    else passages.push({ surah_id: v.surah_id, verse_start: v.verse_number, verse_end: v.verse_number });
  }
  return passages;
}

/** Une seule ligne par passage, même si plusieurs échéances sont passées. */
export function revisionsDues(revisions: Revision[], jour: string): RevisionDue[] {
  const parPassage = new Map<string, Revision>();
  for (const r of revisions) {
    if (r.status !== "a_faire" || r.due_date > jour) continue;
    const actuelle = parPassage.get(cle(r));
    if (!actuelle || r.due_date > actuelle.due_date) parPassage.set(cle(r), r);
  }
  return [...parPassage.values()]
    .map((r) => ({ ...r, retard: r.due_date < jour }))
    .sort(
      (a, b) =>
        Number(b.reason === "a_retravailler") - Number(a.reason === "a_retravailler") ||
        a.due_date.localeCompare(b.due_date) ||
        a.interval_days - b.interval_days,
    );
}

/**
 * Roulement des passages acquis : le plus anciennement révisé d'abord, sans ceux
 * qui suivent déjà un cycle J+1 à J+30, jusqu'à remplir l'objectif de versets.
 */
export function roulement(
  versets: Verset[],
  revisions: Revision[],
  direction: Profil["direction"],
  versetsRestants: number,
  jour: string,
): BlocRoulement[] {
  if (versetsRestants <= 0) return [];
  const enCycle = revisions.filter((r) => r.status === "a_faire");
  const blocs = new Map<string, Verset[]>();
  for (const v of versets) {
    if (v.status === "en_cours") continue;
    if (
      enCycle.some(
        (r) => r.surah_id === v.surah_id && r.verse_start <= v.verse_number && r.verse_end >= v.verse_number,
      )
    )
      continue;
    const id = `${v.surah_id}:${Math.floor((v.verse_number - 1) / TAILLE_BLOC)}`;
    blocs.set(id, [...(blocs.get(id) ?? []), v]);
  }

  const candidats = [...blocs.values()]
    .flatMap((bloc) =>
      enPassages(bloc).map((p) => {
        const dates = bloc
          .filter((v) => v.verse_number >= p.verse_start && v.verse_number <= p.verse_end)
          .map((v) => v.last_reviewed_on);
        const derniere = dates.includes(null) ? null : (dates as string[]).sort()[0];
        return { ...p, derniere };
      }),
    )
    .filter((p) => p.derniere !== jour)
    .sort(
      (a, b) =>
        (a.derniere ?? "").localeCompare(b.derniere ?? "") ||
        (direction === "desc" ? b.surah_id - a.surah_id : a.surah_id - b.surah_id) ||
        a.verse_start - b.verse_start,
    );

  const choisis: BlocRoulement[] = [];
  let total = 0;
  for (const c of candidats) {
    if (total >= versetsRestants) break;
    choisis.push(c);
    total += taille(c);
  }
  return choisis;
}

export function nouveauDuJour(
  profil: Profil,
  programme: Etape[],
  versets: Verset[],
  seancesDuJour: Seance[],
  jour: string,
): Nouveau {
  const etapes = [...programme].sort((a, b) => a.position - b.position);
  const suivante = etapes.find((e) => !e.done_on);
  const faiteAujourdhui = etapes.filter((e) => e.done_on === jour).at(-1);
  if (faiteAujourdhui) return { etat: "fait", etape: faiteAujourdhui };
  if (!suivante) return { etat: "termine" };

  const dansEtape = (v: Verset) =>
    v.surah_id === suivante.surah_id &&
    v.verse_number >= suivante.verse_start &&
    v.verse_number <= suivante.verse_end;

  if (suivante.kind === "hifdh") {
    // Pas de nouveaux versets tant qu'un passage du programme reste fragile.
    const souratesProgramme = new Set(etapes.filter((e) => e.done_on).map((e) => e.surah_id));
    souratesProgramme.add(suivante.surah_id);
    const fragiles = versets.filter(
      (v) =>
        souratesProgramme.has(v.surah_id) &&
        !dansEtape(v) &&
        v.last_mastery !== null &&
        !maitriseSuffisante(v, profil.required_mastery),
    );
    if (fragiles.length) return { etat: "consolider", etape: suivante, passages: enPassages(fragiles) };
  }

  return {
    etat: "a_faire",
    etape: suivante,
    dejaTenteAujourdhui: seancesDuJour.some((s) => contient(s, suivante)),
    reprise: versets.some((v) => dansEtape(v) && v.last_mastery === "a_retravailler"),
  };
}

export function construirePlan(entree: {
  jour: string;
  profil: Profil;
  versets: Verset[];
  revisions: Revision[];
  programme: Etape[];
  seancesDuJour: Seance[];
}): Plan {
  const { jour, profil, versets, revisions, programme, seancesDuJour } = entree;
  const dues = revisionsDues(revisions, jour);
  const murajaaFaite = seancesDuJour.filter((s) => s.type === "murajaa");
  const restants =
    profil.murajaa_verses_per_day -
    [...dues, ...murajaaFaite].reduce((n, p) => n + taille(p), 0);
  return {
    revisions: dues,
    roulement: roulement(versets, revisions, profil.direction, restants, jour),
    murajaaFaite,
    nouveau: nouveauDuJour(profil, programme, versets, seancesDuJour, jour),
  };
}

export type BilanSourate = {
  id: number;
  statut: StatutSourate;
  memorises: number;
  aConsolider: number;
  valides: number;
};

export function bilanSourates(versets: Verset[]): BilanSourate[] {
  const bilans = SOURATES.map((s) => ({ id: s.id, suivis: 0, memorises: 0, aConsolider: 0, valides: 0 }));
  for (const v of versets) {
    const b = bilans[v.surah_id - 1];
    b.suivis++;
    if (v.status !== "en_cours") b.memorises++;
    if (v.status === "a_consolider") b.aConsolider++;
    if (v.mastery_validated_on) b.valides++;
  }
  return bilans.map(({ suivis, ...b }) => ({
    ...b,
    statut:
      suivis === 0
        ? "non_commence"
        : b.memorises < SOURATES[b.id - 1].versets
          ? "en_cours"
          : b.aConsolider > 0
            ? "a_consolider"
            : "memorise",
  }));
}

/** Sourates dont tous les versets sont mémorisés, à consolider ou non. */
export const souratesEntieres = (versets: Verset[]): number[] =>
  bilanSourates(versets).filter((b) => b.statut === "memorise" || b.statut === "a_consolider").map((b) => b.id);

/** Sourates déclarées acquises en entier, sans aucune séance dans l'application. */
export function souratesDeclarees(versets: Verset[]): number[] {
  const travaillees = new Set(versets.filter((v) => v.last_mastery !== null).map((v) => v.surah_id));
  return souratesEntieres(versets).filter((id) => !travaillees.has(id));
}
