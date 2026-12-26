export type Maitrise = "bon" | "moyen" | "a_retravailler";
export type TypeSeance = "hifdh" | "murajaa";
export type StatutVerset = "en_cours" | "memorise" | "a_consolider";
export type StatutSourate = "non_commence" | StatutVerset;

export type Profil = {
  user_id: string;
  display_name: string;
  timezone: string;
  direction: "desc" | "asc";
  level: "debutant" | "moyen" | "avance";
  level_notes: string;
  known_from: number;
  known_to: number;
  known_confirmed_on: string | null;
  known_with_tajwid: boolean;
  murajaa_minutes: number;
  hifdh_minutes: number;
  tajwid_minutes: number;
  new_verses_per_day: number;
  murajaa_verses_per_day: number;
  required_mastery: "moyen" | "bon";
};

export type Seance = {
  id: string;
  date: string;
  surah_id: number;
  verse_start: number;
  verse_end: number;
  type: TypeSeance;
  duration_minutes: number;
  errors: number;
  mastery: Maitrise;
  comments: string;
  tajwid_checked: boolean;
  tajwid_teacher_validated: boolean;
  created_at: string;
};

export type Verset = {
  surah_id: number;
  verse_number: number;
  status: StatutVerset;
  memorized_on: string | null;
  last_mastery: Maitrise | null;
  last_reviewed_on: string | null;
  mastery_validated_on: string | null;
  mastery_validated_by: "apprenant" | "enseignant" | null;
};

export type Revision = {
  id: string;
  surah_id: number;
  verse_start: number;
  verse_end: number;
  interval_days: number;
  due_date: string;
  reason: "nouveau" | "a_retravailler";
  status: "a_faire" | "faite" | "annulee";
  closed_on: string | null;
};

export type Etape = {
  id: string;
  position: number;
  surah_id: number;
  verse_start: number;
  verse_end: number;
  kind: "hifdh" | "evaluation";
  done_on: string | null;
};

export type Passage = { surah_id: number; verse_start: number; verse_end: number };
