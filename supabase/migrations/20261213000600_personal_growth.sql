-- =============================================================================
-- Phase 6 – Persönliche Entwicklung
-- Check-ins, Reflexionsbuch (Reflexionen, Erfolgsmomente, Veränderungen),
-- persönliche Ziele, Stärken/Interessen, Einzelfreigaben an eine Lehrkraft mit
-- Zugriffsprotokoll, Resonanzpunkte und Abzeichen.
--
-- Grundsätze (freigegebene Entscheidungen 2026-12-13):
-- * Alles ist ausschließlich für die Eigentümer:in lesbar – keine Policy für
--   Lehrkräfte, Eltern, Support oder Administration.
-- * Freitexte von Check-ins und Reflexionsbuch werden vom Next.js-Server
--   verschlüsselt (AES-256-GCM, Schlüssel nur serverseitig). Die Datenbank
--   akzeptiert in diesen Spalten nur das Chiffrat-Format `rv1.<key>.<iv>.<data>`
--   und kann Klartext so nicht versehentlich speichern.
-- * Teilen nur einzeln, nur mit einer ausgewählten Lehrkraft einer aktiven
--   Klasse, widerrufbar; jeder Abruf wird protokolliert und ist für die
--   Eigentümer:in sichtbar. Bei „Immer privat“ ist Teilen gesperrt.
-- * Resonanzpunkte und Abzeichen nur aus Lernaktivität und erreichten Zielen –
--   nie aus Check-ins oder Reflexionen, nie Abzüge (Ereignisse bleiben bestehen).
-- =============================================================================

-- Chiffrat-Format (siehe src/lib/crypto/private-content.ts)
create function private.is_ciphertext(p_value text, p_max integer)
returns boolean language sql immutable set search_path = '' as $$
  select p_value is null
      or (char_length(p_value) <= p_max
          and p_value ~ '^rv1\.[a-z0-9]{1,16}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$')
$$;

-- -----------------------------------------------------------------------------
-- Check-ins
-- -----------------------------------------------------------------------------
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  energy smallint check (energy between 1 and 5),
  calm smallint check (calm between 1 and 5),
  connection smallint check (connection between 1 and 5),
  confidence smallint check (confidence between 1 and 5),
  -- „Was beschäftigt dich heute?“ (≤ 200 Zeichen Klartext)
  note_enc text check (private.is_ciphertext(note_enc, 1400)),
  -- „Was hat dir heute gutgetan?“ (≤ 500 Zeichen Klartext)
  reflection_enc text check (private.is_ciphertext(reflection_enc, 3200)),
  topics text[] not null default '{}'
    check (topics <@ array['school', 'friends', 'family', 'self']::text[] and cardinality(topics) <= 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (energy is not null or calm is not null or connection is not null or confidence is not null
         or note_enc is not null or reflection_enc is not null or cardinality(topics) > 0)
);
create index checkins_user_idx on public.checkins (user_id, created_at desc);
create trigger checkins_updated_at before update on public.checkins
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Reflexionsbuch: Reflexionen, Erfolgsmomente, Veränderungen
-- -----------------------------------------------------------------------------
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null default 'reflection' check (kind in ('reflection', 'success', 'change')),
  title_enc text check (private.is_ciphertext(title_enc, 1000)),
  body_enc text not null check (private.is_ciphertext(body_enc, 30000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index journal_entries_user_idx on public.journal_entries (user_id, created_at desc);
create trigger journal_entries_updated_at before update on public.journal_entries
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Persönliche Ziele mit Schritten
-- -----------------------------------------------------------------------------
create table public.personal_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  note text check (char_length(note) <= 500),
  target_date date,
  status text not null default 'active' check (status in ('active', 'achieved', 'paused')),
  achieved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index personal_goals_user_idx on public.personal_goals (user_id, status);
create trigger personal_goals_updated_at before update on public.personal_goals
  for each row execute function private.set_updated_at();

create table public.goal_steps (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.personal_goals (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 120),
  position smallint not null default 0 check (position between 0 and 50),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index goal_steps_goal_idx on public.goal_steps (goal_id, position);

-- Ereignis „Ziel erreicht“ bleibt bestehen, auch wenn das Ziel später gelöscht
-- oder wieder geöffnet wird (keine Punktabzüge, kein mehrfaches Sammeln).
create table public.goal_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  goal_id uuid references public.personal_goals (id) on delete set null,
  occurred_at timestamptz not null default now()
);
create unique index goal_events_goal_once on public.goal_events (goal_id) where goal_id is not null;
create index goal_events_user_idx on public.goal_events (user_id, occurred_at);

-- -----------------------------------------------------------------------------
-- Stärken und Interessen (freie Einträge der Person, keine vorgegebenen Inhalte)
-- -----------------------------------------------------------------------------
create table public.personal_traits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('strength', 'interest')),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (user_id, kind, label)
);

-- -----------------------------------------------------------------------------
-- Einzelfreigaben und Zugriffsprotokoll
-- -----------------------------------------------------------------------------
create table public.entry_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  checkin_id uuid references public.checkins (id) on delete cascade,
  journal_id uuid references public.journal_entries (id) on delete cascade,
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  check ((checkin_id is null) <> (journal_id is null))
);
create unique index entry_shares_active_checkin on public.entry_shares (checkin_id, teacher_id)
  where revoked_at is null and checkin_id is not null;
create unique index entry_shares_active_journal on public.entry_shares (journal_id, teacher_id)
  where revoked_at is null and journal_id is not null;
create index entry_shares_teacher_idx on public.entry_shares (teacher_id) where revoked_at is null;
create index entry_shares_owner_idx on public.entry_shares (owner_id);

create table public.entry_access_log (
  id bigint generated always as identity primary key,
  share_id uuid not null references public.entry_shares (id) on delete cascade,
  viewer_id uuid references public.profiles (id) on delete set null,
  viewed_at timestamptz not null default now()
);
create index entry_access_log_share_idx on public.entry_access_log (share_id, viewed_at desc);

-- -----------------------------------------------------------------------------
-- Abzeichen (Definitionen; Namen über i18n-Schlüssel, später im CMS pflegbar)
-- -----------------------------------------------------------------------------
create table public.badges (
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  metric text not null check (metric in ('contents', 'modules', 'exercises', 'goals', 'learning_days')),
  threshold integer not null check (threshold between 1 and 10000),
  sort_order integer not null default 0
);
insert into public.badges (key, metric, threshold, sort_order) values
  ('first_step', 'contents', 1, 10),
  ('ten_units', 'contents', 10, 20),
  ('first_exercise', 'exercises', 1, 30),
  ('ten_exercises', 'exercises', 10, 40),
  ('first_module', 'modules', 1, 50),
  ('five_modules', 'modules', 5, 60),
  ('ten_modules', 'modules', 10, 70),
  ('first_goal', 'goals', 1, 80),
  ('five_goals', 'goals', 5, 90),
  ('seven_days', 'learning_days', 7, 100);

insert into public.app_settings (key, value) values
  ('growth.points', '{"content": 10, "module": 25, "goal": 20}')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- Schutz-Trigger: Grenzen je Konto, Ziel-Ereignisse, Schritte gehören zum Ziel
-- -----------------------------------------------------------------------------
create function private.limit_personal_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_count integer; v_max integer; v_window interval;
begin
  -- Schutz vor Missbrauch/Fehlbedienung; großzügig für normale Nutzung.
  if tg_table_name = 'checkins' then
    select count(*) into v_count from public.checkins
     where user_id = new.user_id and created_at > now() - interval '1 day';
    v_max := 10;
  elsif tg_table_name = 'journal_entries' then
    select count(*) into v_count from public.journal_entries
     where user_id = new.user_id and created_at > now() - interval '1 day';
    v_max := 50;
  elsif tg_table_name = 'personal_goals' then
    select count(*) into v_count from public.personal_goals
     where user_id = new.user_id and status <> 'achieved';
    v_max := 20;
  elsif tg_table_name = 'goal_steps' then
    select count(*) into v_count from public.goal_steps where goal_id = new.goal_id;
    v_max := 20;
  elsif tg_table_name = 'personal_traits' then
    select count(*) into v_count from public.personal_traits where user_id = new.user_id and kind = new.kind;
    v_max := 30;
  end if;
  if v_count >= v_max then
    raise exception 'limit reached' using errcode = 'RS429';
  end if;
  return new;
end;
$$;

create trigger checkins_limit before insert on public.checkins
  for each row execute function private.limit_personal_rows();
create trigger journal_entries_limit before insert on public.journal_entries
  for each row execute function private.limit_personal_rows();
create trigger personal_goals_limit before insert on public.personal_goals
  for each row execute function private.limit_personal_rows();
create trigger goal_steps_limit before insert on public.goal_steps
  for each row execute function private.limit_personal_rows();
create trigger personal_traits_limit before insert on public.personal_traits
  for each row execute function private.limit_personal_rows();

create function private.goal_status_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'achieved' and (tg_op = 'INSERT' or old.status is distinct from 'achieved') then
    new.achieved_at := now();
  elsif new.status <> 'achieved' then
    new.achieved_at := null;
  end if;
  return new;
end;
$$;
create trigger personal_goals_status before insert or update of status on public.personal_goals
  for each row execute function private.goal_status_change();

create function private.goal_achieved_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'achieved' then
    insert into public.goal_events (user_id, goal_id) values (new.user_id, new.id)
    on conflict (goal_id) where goal_id is not null do nothing;
  end if;
  return null;
end;
$$;
create trigger personal_goals_event after insert or update of status on public.personal_goals
  for each row execute function private.goal_achieved_event();

create function private.check_goal_step() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.personal_goals g where g.id = new.goal_id and g.user_id = new.user_id) then
    raise exception 'goal not owned' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger goal_steps_owner before insert or update on public.goal_steps
  for each row execute function private.check_goal_step();

-- -----------------------------------------------------------------------------
-- Teilen
-- -----------------------------------------------------------------------------

-- Lehrkräfte, mit denen die Person teilen kann: Lehrkräfte ihrer aktiven,
-- nicht archivierten Klassen. Nur Schülerkonten mit Teilen-Modus „Jedes Mal
-- entscheiden“; gesperrte Konten nie.
create function public.my_share_targets()
returns table (teacher_id uuid, teacher_name text, class_id uuid, class_name text)
language sql stable security definer set search_path = '' as $$
  select t.teacher_id, coalesce(p.display_name, p.username, ''), c.id, c.name
    from public.class_memberships m
    join public.classes c on c.id = m.class_id and c.archived_at is null
    join public.class_teachers t on t.class_id = c.id
    join public.profiles p on p.id = t.teacher_id
    join public.profiles me on me.id = m.student_id
    join public.user_preferences up on up.user_id = m.student_id
   where m.student_id = auth.uid() and m.status = 'active'
     and me.account_kind = 'student' and me.access_disabled_at is null
     and up.sharing_mode = 'ask_each_time'
     and p.access_disabled_at is null
   order by c.name, t.is_owner desc, p.display_name
$$;

create function public.share_entry(p_type text, p_entry uuid, p_teacher uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_class uuid; v_share uuid; v_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_type = 'checkin' then
    select user_id into v_owner from public.checkins where id = p_entry;
  elsif p_type = 'journal' then
    select user_id into v_owner from public.journal_entries where id = p_entry;
  else
    raise exception 'invalid type' using errcode = '22023';
  end if;
  if v_owner is distinct from auth.uid() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select st.class_id into v_class from public.my_share_targets() st where st.teacher_id = p_teacher limit 1;
  if v_class is null then
    raise exception 'teacher not available' using errcode = '42501';
  end if;
  if not private.hit_rate_limit('share_entry', auth.uid()::text, 30, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;

  select id into v_share from public.entry_shares
   where teacher_id = p_teacher and revoked_at is null
     and (checkin_id = p_entry or journal_id = p_entry);
  if v_share is null then
    insert into public.entry_shares (owner_id, checkin_id, journal_id, teacher_id, class_id)
    values (auth.uid(),
            case when p_type = 'checkin' then p_entry end,
            case when p_type = 'journal' then p_entry end,
            p_teacher, v_class)
    returning id into v_share;
    -- Protokoll ohne Inhalt
    perform private.audit('entry.share', 'entry_shares', v_share, private.class_school(v_class),
                          jsonb_build_object('type', p_type));
  end if;
  return v_share;
end;
$$;

create function public.revoke_share(p_share uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.entry_shares set revoked_at = now()
   where id = p_share and owner_id = auth.uid() and revoked_at is null;
  if found then
    perform private.audit('entry.share_revoke', 'entry_shares', p_share, null, '{}'::jsonb);
  end if;
end;
$$;

-- Eine Freigabe ist für die Lehrkraft nur gültig, solange sie nicht widerrufen
-- ist, die Lehrkraft die Klasse noch unterrichtet und die Schüler:in noch
-- aktives Mitglied der (nicht archivierten) Klasse ist.
create function private.share_is_open(p_share uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.entry_shares s
      join public.classes c on c.id = s.class_id and c.archived_at is null
      join public.class_teachers t on t.class_id = s.class_id and t.teacher_id = s.teacher_id
      join public.class_memberships m on m.class_id = s.class_id and m.student_id = s.owner_id and m.status = 'active'
     where s.id = p_share and s.teacher_id = p_user and s.revoked_at is null
  )
$$;

create function public.shared_with_me()
returns table (share_id uuid, entry_type text, owner_name text, class_name text,
               shared_at timestamptz, entry_updated_at timestamptz, last_viewed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id,
         case when s.checkin_id is not null then 'checkin' else 'journal' end,
         coalesce(p.display_name, p.username, ''),
         c.name,
         s.created_at,
         coalesce(ci.updated_at, j.updated_at),
         (select max(l.viewed_at) from public.entry_access_log l where l.share_id = s.id and l.viewer_id = auth.uid())
    from public.entry_shares s
    join public.profiles p on p.id = s.owner_id
    join public.classes c on c.id = s.class_id
    left join public.checkins ci on ci.id = s.checkin_id
    left join public.journal_entries j on j.id = s.journal_id
   where s.teacher_id = auth.uid() and private.share_is_open(s.id)
   order by s.created_at desc
$$;

-- Öffnet eine Freigabe und protokolliert den Abruf. Liefert verschlüsselte
-- Texte; entschlüsselt wird nur im Next.js-Server.
create function public.open_shared_entry(p_share uuid)
returns table (share_id uuid, owner_id uuid, owner_name text, class_name text, entry_type text, kind text,
               energy smallint, calm smallint, connection smallint, confidence smallint,
               topics text[], note_enc text, reflection_enc text, title_enc text, body_enc text,
               created_at timestamptz, updated_at timestamptz, shared_at timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.share_is_open(p_share) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.entry_access_log (share_id, viewer_id) values (p_share, auth.uid());
  return query
  select s.id, s.owner_id, coalesce(p.display_name, p.username, ''), c.name,
         case when s.checkin_id is not null then 'checkin' else 'journal' end,
         j.kind, ci.energy, ci.calm, ci.connection, ci.confidence, ci.topics,
         ci.note_enc, ci.reflection_enc, j.title_enc, j.body_enc,
         coalesce(ci.created_at, j.created_at), coalesce(ci.updated_at, j.updated_at), s.created_at
    from public.entry_shares s
    join public.profiles p on p.id = s.owner_id
    join public.classes c on c.id = s.class_id
    left join public.checkins ci on ci.id = s.checkin_id
    left join public.journal_entries j on j.id = s.journal_id
   where s.id = p_share;
end;
$$;

-- Übersicht für „Datenschutz & Freigaben“ (nur eigene Zahlen)
create function public.my_privacy_overview()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'sharing_mode', (select sharing_mode from public.user_preferences where user_id = auth.uid()),
    'checkins', (select count(*) from public.checkins where user_id = auth.uid()),
    'journal', (select count(*) from public.journal_entries where user_id = auth.uid()),
    'shared', (select count(distinct coalesce(checkin_id, journal_id)) from public.entry_shares
                where owner_id = auth.uid() and revoked_at is null),
    'views', (select count(*) from public.entry_access_log l join public.entry_shares s on s.id = l.share_id
               where s.owner_id = auth.uid())
  )
$$;

-- -----------------------------------------------------------------------------
-- Resonanzpunkte und Abzeichen (nur Lernen + erreichte Ziele; monoton)
-- -----------------------------------------------------------------------------
create function public.my_achievements()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_points jsonb := coalesce((select value from public.app_settings where key = 'growth.points'),
                             '{"content": 10, "module": 25, "goal": 20}');
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  with firsts as (
    -- erster Abschluss je Einheit (Zurücksetzen nimmt nichts weg)
    select e.content_id, min(e.occurred_at) as at
      from public.learning_events e
     where e.user_id = v_user and e.kind = 'completed'
     group by e.content_id
  ), units as (
    select f.content_id, f.at, mc.kind = 'exercise' as is_exercise, mc.module_id
      from firsts f join public.module_contents mc on mc.id = f.content_id
  ), modules_done as (
    -- Modul gilt als geschafft, sobald alle Pflichteinheiten einmal abgeschlossen wurden
    select mc.module_id, max(u.at) as at
      from public.module_contents mc
      left join units u on u.content_id = mc.id
     where mc.status = 'published' and mc.is_required and mc.audience = 'learner'
       and mc.module_id in (select module_id from units)
     group by mc.module_id
    having bool_and(u.content_id is not null)
  ), goals as (
    select occurred_at as at from public.goal_events where user_id = v_user
  ), days as (
    select (min(at) at time zone 'Europe/Berlin')::date as d, min(at) as at
      from units group by (at at time zone 'Europe/Berlin')::date
  ), metric as (
    select 'contents' as m, at from units
    union all select 'exercises', at from units where is_exercise
    union all select 'modules', at from modules_done
    union all select 'goals', at from goals
    union all select 'learning_days', at from days
  ), ranked as (
    select m, at, row_number() over (partition by m order by at) as n from metric
  ), counts as (
    select m, count(*)::int as c from metric group by m
  )
  select jsonb_build_object(
    'points',
      coalesce((select c from counts where m = 'contents'), 0) * (v_points ->> 'content')::int
      + coalesce((select c from counts where m = 'modules'), 0) * (v_points ->> 'module')::int
      + coalesce((select c from counts where m = 'goals'), 0) * (v_points ->> 'goal')::int,
    'counts', jsonb_build_object(
      'contents', coalesce((select c from counts where m = 'contents'), 0),
      'exercises', coalesce((select c from counts where m = 'exercises'), 0),
      'modules', coalesce((select c from counts where m = 'modules'), 0),
      'goals', coalesce((select c from counts where m = 'goals'), 0),
      'learning_days', coalesce((select c from counts where m = 'learning_days'), 0)),
    'badges', coalesce((
      select jsonb_agg(jsonb_build_object(
               'key', b.key, 'metric', b.metric, 'threshold', b.threshold,
               'progress', least(coalesce((select c from counts where m = b.metric), 0), b.threshold),
               'earned_at', (select r.at from ranked r where r.m = b.metric and r.n = b.threshold))
             order by b.sort_order)
        from public.badges b), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.checkins enable row level security;
alter table public.journal_entries enable row level security;
alter table public.personal_goals enable row level security;
alter table public.goal_steps enable row level security;
alter table public.goal_events enable row level security;
alter table public.personal_traits enable row level security;
alter table public.entry_shares enable row level security;
alter table public.entry_access_log enable row level security;
alter table public.badges enable row level security;

revoke all on public.checkins, public.journal_entries, public.personal_goals, public.goal_steps,
  public.goal_events, public.personal_traits, public.entry_shares, public.entry_access_log, public.badges
  from anon, authenticated;

-- Eigene Einträge: lesen, anlegen, ändern (ohne Eigentümer/Zeitpunkt), löschen
grant select, insert, delete on public.checkins, public.journal_entries, public.personal_goals,
  public.goal_steps, public.personal_traits to authenticated;
grant update (energy, calm, connection, confidence, note_enc, reflection_enc, topics) on public.checkins to authenticated;
grant update (kind, title_enc, body_enc) on public.journal_entries to authenticated;
grant update (title, note, target_date, status) on public.personal_goals to authenticated;
grant update (label, position, done_at) on public.goal_steps to authenticated;
grant select on public.goal_events, public.entry_shares, public.entry_access_log, public.badges to authenticated;

create policy "own checkins" on public.checkins for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own journal" on public.journal_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own goals" on public.personal_goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own goal steps" on public.goal_steps for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own traits" on public.personal_traits for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own goal events" on public.goal_events for select to authenticated
  using (user_id = (select auth.uid()));
-- Freigaben und Protokoll: nur die Eigentümer:in liest direkt; Lehrkräfte nur über RPC.
create policy "own shares" on public.entry_shares for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "own access log" on public.entry_access_log for select to authenticated
  using (exists (select 1 from public.entry_shares s where s.id = share_id and s.owner_id = (select auth.uid())));
create policy "badges readable" on public.badges for select to authenticated using (true);

revoke all on function public.my_share_targets(), public.share_entry(text, uuid, uuid), public.revoke_share(uuid),
  public.shared_with_me(), public.open_shared_entry(uuid), public.my_privacy_overview(), public.my_achievements()
  from public, anon;
grant execute on function public.my_share_targets(), public.share_entry(text, uuid, uuid), public.revoke_share(uuid),
  public.shared_with_me(), public.open_shared_entry(uuid), public.my_privacy_overview(), public.my_achievements()
  to authenticated;
-- is_ciphertext bleibt ausführbar (wird in CHECK-Bedingungen mit den Rechten der Person ausgewertet).
revoke all on function private.share_is_open(uuid, uuid) from public, anon, authenticated;
