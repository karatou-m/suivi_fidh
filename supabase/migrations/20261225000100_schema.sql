-- Suivi Hifdh : tables, sécurité et règles de révision.

-- ---------------------------------------------------------------- Tables

create table public.surahs (
  id smallint primary key check (id between 1 and 114),
  name_ar text not null,
  name_fr text not null,
  meaning_fr text not null,
  verse_count smallint not null check (verse_count > 0),
  revelation text not null
);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  language text not null default 'fr',
  timezone text not null default 'Europe/Paris',
  direction text not null default 'desc' check (direction in ('desc', 'asc')),
  level text not null default 'moyen' check (level in ('debutant', 'moyen', 'avance')),
  level_notes text not null default 'Quelques hésitations et oublis.',
  known_from smallint not null default 83 check (known_from between 1 and 114),
  known_to smallint not null default 114 check (known_to between 1 and 114),
  known_confirmed_on date,
  known_with_tajwid boolean not null default true,
  murajaa_minutes smallint not null default 25 check (murajaa_minutes between 0 and 600),
  hifdh_minutes smallint not null default 15 check (hifdh_minutes between 0 and 600),
  tajwid_minutes smallint not null default 5 check (tajwid_minutes between 0 and 600),
  new_verses_per_day smallint not null default 3 check (new_verses_per_day between 1 and 50),
  murajaa_verses_per_day smallint not null default 40 check (murajaa_verses_per_day between 0 and 1000),
  required_mastery text not null default 'moyen' check (required_mastery in ('moyen', 'bon')),
  created_at timestamptz not null default now(),
  check (known_from <= known_to)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  surah_id smallint not null references public.surahs (id),
  verse_start smallint not null check (verse_start >= 1),
  verse_end smallint not null,
  type text not null check (type in ('hifdh', 'murajaa')),
  duration_minutes smallint not null check (duration_minutes between 1 and 600),
  errors smallint not null default 0 check (errors between 0 and 999),
  mastery text not null check (mastery in ('bon', 'moyen', 'a_retravailler')),
  comments text not null default '' check (length(comments) <= 2000),
  tajwid_checked boolean not null default false,
  tajwid_teacher_validated boolean not null default false,
  -- État des versets avant la séance : permet d'annuler exactement une saisie.
  previous_progress jsonb not null default '[]',
  created_at timestamptz not null default clock_timestamp(),
  check (verse_end >= verse_start),
  check (tajwid_checked or not tajwid_teacher_validated)
);
create index sessions_user_date on public.sessions (user_id, date desc, created_at desc);
create index sessions_user_surah on public.sessions (user_id, surah_id, created_at desc);

create table public.verse_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  surah_id smallint not null references public.surahs (id),
  verse_number smallint not null check (verse_number >= 1),
  status text not null check (status in ('en_cours', 'memorise', 'a_consolider')),
  source text not null default 'manuel' check (source in ('initial', 'manuel', 'seance')),
  memorized_on date,
  last_mastery text check (last_mastery in ('bon', 'moyen', 'a_retravailler')),
  last_reviewed_on date,
  -- La maîtrise est toujours validée à la main, jamais déduite.
  mastery_validated_on date,
  mastery_validated_by text check (mastery_validated_by in ('apprenant', 'enseignant')),
  last_session_id uuid references public.sessions (id) on delete set null,
  primary key (user_id, surah_id, verse_number),
  check ((mastery_validated_on is null) = (mastery_validated_by is null))
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  surah_id smallint not null references public.surahs (id),
  verse_start smallint not null,
  verse_end smallint not null,
  interval_days smallint not null check (interval_days in (1, 2, 4, 7, 15, 30)),
  due_date date not null,
  reason text not null check (reason in ('nouveau', 'a_retravailler')),
  status text not null default 'a_faire' check (status in ('a_faire', 'faite', 'annulee')),
  created_by_session uuid not null references public.sessions (id) on delete cascade,
  closed_by_session uuid references public.sessions (id) on delete set null,
  closed_on date,
  check (verse_end >= verse_start)
);
create index reviews_user_due on public.reviews (user_id, status, due_date);
create index reviews_created_by on public.reviews (created_by_session);
create index reviews_closed_by on public.reviews (closed_by_session);

create table public.program_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position integer not null,
  surah_id smallint not null references public.surahs (id),
  verse_start smallint not null,
  verse_end smallint not null,
  kind text not null check (kind in ('hifdh', 'evaluation')),
  done_on date,
  done_by_session uuid references public.sessions (id) on delete set null,
  unique (user_id, position),
  check (verse_end >= verse_start)
);

-- -------------------------------------------------------------- Sécurité

alter table public.surahs enable row level security;
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.verse_progress enable row level security;
alter table public.reviews enable row level security;
alter table public.program_items enable row level security;

create policy "lecture des sourates" on public.surahs
  for select to authenticated using (true);
create policy "mon profil : lecture" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "mon profil : modification" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "mes seances" on public.sessions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "mes versets" on public.verse_progress
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "mes revisions" on public.reviews
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "mon programme" on public.program_items
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.surahs, public.profiles, public.sessions, public.verse_progress,
  public.reviews, public.program_items from anon, authenticated;
grant select on public.surahs to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.sessions to authenticated;
-- Passage, date et évaluation d'une séance pilotent les révisions : ils ne se
-- modifient pas après coup, on supprime la séance et on la ressaisit.
grant update (duration_minutes, errors, comments, tajwid_checked, tajwid_teacher_validated)
  on public.sessions to authenticated;
grant select, insert, update, delete on public.verse_progress, public.reviews,
  public.program_items to authenticated;

-- ------------------------------------------------------------- Fonctions
-- Toutes s'exécutent avec les droits de l'appelant : la sécurité par ligne s'applique.

create function public.user_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone coalesce(
    (select timezone from public.profiles where user_id = auth.uid()), 'Europe/Paris'))::date
$$;

create function public.check_passage(p_surah int, p_start int, p_end int) returns void
language plpgsql stable set search_path = '' as $$
declare v_count int;
begin
  select verse_count into v_count from public.surahs where id = p_surah;
  if v_count is null then raise exception 'Sourate inconnue.' using errcode = 'P0001'; end if;
  if p_start is null or p_end is null or p_start < 1 or p_end < p_start or p_end > v_count then
    raise exception 'Versets invalides : cette sourate compte % versets.', v_count using errcode = 'P0001';
  end if;
end $$;

-- Une évaluation suffit-elle pour avancer ? Un verset acquis sans évaluation est accepté.
create function public.mastery_is_enough(p_mastery text) returns boolean
language sql stable set search_path = '' as $$
  select p_mastery is null or p_mastery = 'bon' or (p_mastery = 'moyen'
    and (select required_mastery from public.profiles where user_id = auth.uid()) = 'moyen')
$$;

-- Ajoute au programme la prochaine sourate non mémorisée (ou celle demandée).
create function public.extend_program(p_surah int default null) returns void
language plpgsql set search_path = '' as $$
declare
  v_profile public.profiles;
  v_surah int := p_surah;
  v_last int;
  v_count int;
  v_verse int;
  v_end int;
  v_pos int;
  v_group_start int;
  v_in_group int := 0;
begin
  select * into v_profile from public.profiles where user_id = auth.uid();
  select coalesce(max(position), 0) into v_pos from public.program_items where user_id = auth.uid();
  select surah_id into v_last from public.program_items
    where user_id = auth.uid() order by position desc limit 1;

  if v_surah is null then
    -- D'abord la suite dans le sens choisi, sinon toute sourate restante.
    select s.id into v_surah from public.surahs s
    where s.verse_count > (select count(*) from public.verse_progress vp
      where vp.user_id = auth.uid() and vp.surah_id = s.id and vp.status <> 'en_cours')
    order by
      case when v_last is null then 0
           when v_profile.direction = 'desc' and s.id <= v_last then 0
           when v_profile.direction = 'asc' and s.id >= v_last then 0
           else 1 end,
      case when v_profile.direction = 'desc' then -s.id else s.id end
    limit 1;
  end if;
  if v_surah is null then return; end if;

  select verse_count into v_count from public.surahs where id = v_surah;
  select min(n) into v_verse from generate_series(1, v_count) n
    where not exists (select 1 from public.verse_progress vp
      where vp.user_id = auth.uid() and vp.surah_id = v_surah and vp.verse_number = n
        and vp.status <> 'en_cours');
  if v_verse is null then return; end if;

  v_group_start := v_verse;
  while v_verse <= v_count loop
    v_end := least(v_verse + v_profile.new_verses_per_day - 1, v_count);
    -- Un reste trop court rejoint la dernière étape (exemple : versets 16 à 19).
    if (v_count - v_end) * 2 < v_profile.new_verses_per_day then v_end := v_count; end if;
    v_pos := v_pos + 1;
    v_in_group := v_in_group + 1;
    insert into public.program_items (position, surah_id, verse_start, verse_end, kind)
      values (v_pos, v_surah, v_verse, v_end, 'hifdh');
    if v_in_group = 6 or v_end = v_count then
      v_pos := v_pos + 1;
      insert into public.program_items (position, surah_id, verse_start, verse_end, kind)
        values (v_pos, v_surah, v_group_start, v_end, 'evaluation');
      v_in_group := 0;
      v_group_start := v_end + 1;
    end if;
    v_verse := v_end + 1;
  end loop;
end $$;

-- Coche les étapes de mémorisation dont tous les versets sont suffisamment maîtrisés.
create function public.refresh_program(p_date date, p_session uuid default null) returns void
language plpgsql set search_path = '' as $$
begin
  update public.program_items i set done_on = p_date, done_by_session = p_session
  where i.user_id = auth.uid() and i.done_on is null and i.kind = 'hifdh'
    and (i.verse_end - i.verse_start + 1) = (
      select count(*) from public.verse_progress vp
      where vp.user_id = auth.uid() and vp.surah_id = i.surah_id
        and vp.verse_number between i.verse_start and i.verse_end
        and vp.status <> 'en_cours' and public.mastery_is_enough(vp.last_mastery));

  if not exists (select 1 from public.program_items
      where user_id = auth.uid() and done_on is null) then
    perform public.extend_program();
  end if;
end $$;

-- Reconstruit la suite du programme (nouveau rythme, nouveau sens ou sourate choisie).
create function public.rebuild_program(p_surah int default null) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.profiles where user_id = auth.uid() for update;
  if p_surah is not null then
    perform public.check_passage(p_surah, 1, 1);
    if (select verse_count from public.surahs where id = p_surah) = (
        select count(*) from public.verse_progress
        where user_id = auth.uid() and surah_id = p_surah and status <> 'en_cours') then
      raise exception 'Cette sourate est déjà entièrement mémorisée.' using errcode = 'P0001';
    end if;
  else
    -- Garde la sourate en cours d'apprentissage.
    select surah_id into p_surah from public.program_items
      where user_id = auth.uid() and done_on is null and kind = 'hifdh' order by position limit 1;
    if p_surah is null then return; end if;
  end if;
  delete from public.program_items where user_id = auth.uid() and done_on is null;
  perform public.extend_program(p_surah);
  perform public.refresh_program(public.user_today());
end $$;

-- Enregistre une séance, l'état des versets, les révisions et le programme en une fois.
create function public.record_session(
  p_date date, p_surah int, p_start int, p_end int, p_type text, p_duration int,
  p_errors int, p_mastery text, p_comments text default '',
  p_tajwid_checked boolean default false, p_tajwid_teacher boolean default false
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid;
  v_previous jsonb;
begin
  perform 1 from public.profiles where user_id = auth.uid() for update;
  if not found then raise exception 'Profil introuvable.' using errcode = 'P0001'; end if;
  perform public.check_passage(p_surah, p_start, p_end);
  if p_date is null or p_date > public.user_today() then
    raise exception 'La date de la séance ne peut pas être dans le futur.' using errcode = 'P0001';
  end if;

  select coalesce(jsonb_agg(to_jsonb(vp)), '[]') into v_previous
  from public.verse_progress vp
  where user_id = auth.uid() and surah_id = p_surah and verse_number between p_start and p_end;

  insert into public.sessions (date, surah_id, verse_start, verse_end, type, duration_minutes,
    errors, mastery, comments, tajwid_checked, tajwid_teacher_validated, previous_progress)
  values (p_date, p_surah, p_start, p_end, p_type, p_duration, p_errors, p_mastery,
    coalesce(p_comments, ''), p_tajwid_checked, p_tajwid_teacher, v_previous)
  returning id into v_id;

  insert into public.verse_progress as vp (surah_id, verse_number, status, source, memorized_on,
    last_mastery, last_reviewed_on, last_session_id)
  select p_surah, n,
    case when p_mastery = 'bon' then 'memorise'
         when p_mastery = 'moyen' or p_type = 'murajaa' then 'a_consolider'
         else 'en_cours' end,
    'seance',
    case when p_mastery <> 'a_retravailler' or p_type = 'murajaa' then p_date end,
    p_mastery, p_date, v_id
  from generate_series(p_start, p_end) n
  on conflict (user_id, surah_id, verse_number) do update set
    status = case when p_mastery = 'bon' then 'memorise'
                  when p_mastery = 'moyen' then 'a_consolider'
                  when vp.status = 'en_cours' then 'en_cours'
                  else 'a_consolider' end,
    memorized_on = coalesce(vp.memorized_on, case when p_mastery <> 'a_retravailler' then p_date end),
    last_mastery = p_mastery,
    last_reviewed_on = greatest(vp.last_reviewed_on, p_date),
    mastery_validated_on = case when p_mastery <> 'a_retravailler' then vp.mastery_validated_on end,
    mastery_validated_by = case when p_mastery <> 'a_retravailler' then vp.mastery_validated_by end,
    last_session_id = v_id;

  -- Une révision est honorée quand la séance couvre tout son passage.
  if p_type = 'murajaa' then
    update public.reviews set status = 'faite', closed_by_session = v_id, closed_on = p_date
    where user_id = auth.uid() and surah_id = p_surah and status = 'a_faire'
      and verse_start >= p_start and verse_end <= p_end and due_date <= p_date;
  end if;

  -- Nouveau Hifdh, ou passage à retravailler : un cycle complet repart à J+1.
  if p_type = 'hifdh' or p_mastery = 'a_retravailler' then
    update public.reviews set status = 'annulee', closed_by_session = v_id, closed_on = p_date
    where user_id = auth.uid() and surah_id = p_surah and status = 'a_faire'
      and verse_start >= p_start and verse_end <= p_end;
    insert into public.reviews (surah_id, verse_start, verse_end, interval_days, due_date, reason, created_by_session)
    select p_surah, p_start, p_end, d, p_date + d,
      case when p_mastery = 'a_retravailler' then 'a_retravailler' else 'nouveau' end, v_id
    from unnest(array[1, 2, 4, 7, 15, 30]) d;
  end if;

  -- L'évaluation prévue au programme est validée si elle couvre tout le passage.
  if public.mastery_is_enough(p_mastery) then
    update public.program_items i set done_on = p_date, done_by_session = v_id
    where i.user_id = auth.uid() and i.done_on is null and i.kind = 'evaluation'
      and i.surah_id = p_surah and i.verse_start >= p_start and i.verse_end <= p_end
      and not exists (select 1 from public.program_items j
        where j.user_id = auth.uid() and j.done_on is null and j.kind = 'hifdh'
          and j.surah_id = i.surah_id and j.position < i.position);
  end if;
  perform public.refresh_program(p_date, v_id);
  return v_id;
end $$;

-- Annule une séance et tous ses effets. Refusé si une séance plus récente touche
-- les mêmes versets, car l'historique deviendrait incohérent.
create function public.delete_session(p_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  s public.sessions;
  v_restored smallint[];
begin
  perform 1 from public.profiles where user_id = auth.uid() for update;
  select * into s from public.sessions where id = p_id and user_id = auth.uid();
  if not found then raise exception 'Séance introuvable.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.sessions x
      where x.user_id = auth.uid() and x.surah_id = s.surah_id and x.created_at > s.created_at
        and x.verse_start <= s.verse_end and x.verse_end >= s.verse_start) then
    raise exception 'Une séance plus récente porte sur les mêmes versets : supprimez-la d''abord.'
      using errcode = 'P0001';
  end if;

  update public.reviews set status = 'a_faire', closed_by_session = null, closed_on = null
    where user_id = auth.uid() and closed_by_session = p_id and created_by_session <> p_id;
  update public.program_items set done_on = null, done_by_session = null
    where user_id = auth.uid() and done_by_session = p_id;

  -- Les versets modifiés à la main depuis la séance gardent leur état actuel.
  with gone as (
    delete from public.verse_progress
    where user_id = auth.uid() and last_session_id = p_id returning verse_number
  ) select array_agg(verse_number) into v_restored from gone;
  insert into public.verse_progress
    select r.* from jsonb_populate_recordset(null::public.verse_progress, s.previous_progress) r
    where r.verse_number = any (v_restored);

  delete from public.sessions where id = p_id and user_id = auth.uid();
end $$;

-- Marquage manuel d'un passage.
create function public.set_verse_status(p_surah int, p_start int, p_end int, p_status text) returns void
language plpgsql set search_path = '' as $$
declare v_today date := public.user_today();
begin
  perform 1 from public.profiles where user_id = auth.uid() for update;
  perform public.check_passage(p_surah, p_start, p_end);
  if p_status = 'non_commence' then
    delete from public.verse_progress
      where user_id = auth.uid() and surah_id = p_surah and verse_number between p_start and p_end;
    update public.reviews set status = 'annulee', closed_on = v_today
      where user_id = auth.uid() and surah_id = p_surah and status = 'a_faire'
        and verse_start >= p_start and verse_end <= p_end;
    return;
  end if;
  insert into public.verse_progress as vp (surah_id, verse_number, status, source, memorized_on)
  select p_surah, n, p_status, 'manuel', case when p_status <> 'en_cours' then v_today end
  from generate_series(p_start, p_end) n
  on conflict (user_id, surah_id, verse_number) do update set
    status = p_status,
    source = 'manuel',
    memorized_on = case when p_status <> 'en_cours' then coalesce(vp.memorized_on, v_today) end,
    last_mastery = case when p_status = 'memorise' and vp.last_mastery = 'a_retravailler'
      then null else vp.last_mastery end,
    mastery_validated_on = case when p_status = 'memorise' then vp.mastery_validated_on end,
    mastery_validated_by = case when p_status = 'memorise' then vp.mastery_validated_by end,
    last_session_id = null;
  perform public.refresh_program(v_today);
end $$;

-- Validation de la maîtrise, déclarée par l'apprenant ou son enseignant (null = retirer).
create function public.validate_mastery(p_surah int, p_start int, p_end int, p_by text) returns void
language plpgsql set search_path = '' as $$
begin
  perform public.check_passage(p_surah, p_start, p_end);
  if p_by is not null and (p_end - p_start + 1) <> (select count(*) from public.verse_progress
      where user_id = auth.uid() and surah_id = p_surah
        and verse_number between p_start and p_end and status = 'memorise') then
    raise exception 'Seuls des versets au statut « mémorisé » peuvent être validés.' using errcode = 'P0001';
  end if;
  update public.verse_progress set
    mastery_validated_by = p_by,
    mastery_validated_on = case when p_by is not null then public.user_today() end
  where user_id = auth.uid() and surah_id = p_surah and verse_number between p_start and p_end;
end $$;

-- Confirme les sourates déjà mémorisées avant l'utilisation de l'application.
create function public.confirm_known_surahs(p_from int, p_to int) returns void
language plpgsql set search_path = '' as $$
begin
  if p_from > p_to then raise exception 'Intervalle de sourates invalide.' using errcode = 'P0001'; end if;
  perform public.check_passage(p_from, 1, 1);
  perform public.check_passage(p_to, 1, 1);
  update public.profiles set known_from = p_from, known_to = p_to,
    known_confirmed_on = public.user_today() where user_id = auth.uid();
  -- Une correction retire les versets déclarés par erreur, jamais ceux travaillés depuis.
  delete from public.verse_progress where user_id = auth.uid() and source = 'initial'
    and last_session_id is null and surah_id not between p_from and p_to;
  insert into public.verse_progress (surah_id, verse_number, status, source)
  select s.id, n, 'memorise', 'initial'
  from public.surahs s cross join lateral generate_series(1, s.verse_count) n
  where s.id between p_from and p_to
  on conflict do nothing;
  perform public.refresh_program(public.user_today());
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

-- ---------------------------------------------------- Nouveau compte
-- Profil préconfiguré et programme de la première semaine (Al-Infitar, sourate 82).

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id);
  insert into public.program_items (user_id, position, surah_id, verse_start, verse_end, kind) values
    (new.id, 1, 82, 1, 3, 'hifdh'),
    (new.id, 2, 82, 4, 6, 'hifdh'),
    (new.id, 3, 82, 7, 9, 'hifdh'),
    (new.id, 4, 82, 10, 12, 'hifdh'),
    (new.id, 5, 82, 13, 15, 'hifdh'),
    (new.id, 6, 82, 16, 19, 'hifdh'),
    (new.id, 7, 82, 1, 19, 'evaluation');
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
