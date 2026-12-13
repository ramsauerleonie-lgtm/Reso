-- =============================================================================
-- Phase 7 – Community und Nachrichten
-- Gruppen (Klasse, Schule, schulübergreifend, Lehrkräfte, Eltern, Programm,
-- eigene Gruppen), Beiträge, Kommentare, wertschätzende Reaktionen, Merkliste,
-- Umfragen, Kategorien, Community-Regeln, Meldungen, Blockieren, Moderation
-- (Vorab-Freigabe, Ausblenden, Entfernen, Anheften, Einschränkungen,
-- Moderationshinweise) und geschützte Nachrichten.
--
-- Freigegebene Entscheidungen (2026-12-13):
-- * Schüler:innen: Klassen- und Schulcommunity sowie Programmgruppen.
--   Lehrkräfte- und Elterncommunity nur für Erwachsene. Die schulübergreifende
--   Schülercommunity ist vorab moderiert: Beiträge erscheinen erst nach Freigabe.
-- * Anonyme Beiträge: andere sehen „Anonym“. Nur Moderator:innen mit
--   moderation.manage können die Urheberschaft bei einer offenen Meldung mit
--   Begründung aufdecken – protokolliert, die Person wird benachrichtigt.
-- * Nachrichten: Klassenchat (Lehrkräfte der Klasse + Schüler:innen), 1:1 unter
--   Schüler:innen nur innerhalb derselben aktiven Klasse, 1:1 unter Erwachsenen
--   (Lehrkräfte derselben Schule, Eltern ↔ Lehrkräfte des eigenen Kindes).
--   Keine privaten 1:1-Nachrichten zwischen Erwachsenen und Minderjährigen.
--   Pro Schule abschaltbar. Keine selbstlöschenden Nachrichten.
-- * Zunächst nur Text; Bilder/Anhänge erst mit Medienprüfung (Phase 9).
--
-- Weitere Grundsätze:
-- * Beiträge und Kommentare sind nicht direkt lesbar (die Urheberschaft
--   anonymer Beiträge bleibt geschützt) – Zugriff nur über RPCs.
-- * Globale Moderator:innen moderieren die übergreifenden Gruppen. In Schul-
--   und Klassengruppen moderieren Lehrkräfte; globale Moderator:innen sehen dort
--   nur gemeldete Inhalte (Admins lesen nicht automatisch alles).
-- * Blockieren blendet nur namentliche Inhalte aus, damit über das Ausblenden
--   keine Rückschlüsse auf anonyme Beiträge möglich sind.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Schulschalter
-- -----------------------------------------------------------------------------
alter table public.schools
  add column community_enabled boolean not null default true,
  add column messaging_enabled boolean not null default true,
  add column student_direct_messages_enabled boolean not null default true;

insert into public.app_settings (key, value, is_public)
values ('community.rules_version', '"draft-2026-12"'::jsonb, true);

-- -----------------------------------------------------------------------------
-- Kategorien
-- -----------------------------------------------------------------------------
create table public.community_categories (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  label_de text not null check (char_length(label_de) between 1 and 40),
  label_en text not null check (char_length(label_en) between 1 and 40),
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.community_categories (key, label_de, label_en, sort_order) values
  ('exchange', 'Austausch', 'Exchange', 10),
  ('motivation', 'Motivation', 'Motivation', 20),
  ('question', 'Fragen', 'Questions', 30);

-- -----------------------------------------------------------------------------
-- Gruppen
-- -----------------------------------------------------------------------------
create table public.community_groups (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('class', 'school', 'students_global', 'teachers', 'parents', 'program', 'custom')),
  school_id uuid references public.schools (id) on delete cascade,
  class_id uuid unique references public.classes (id) on delete cascade,
  program_id uuid references public.programs (id) on delete cascade,
  title text check (char_length(title) between 2 and 80),
  description text check (char_length(description) <= 300),
  moderation_mode text not null default 'post' check (moderation_mode in ('post', 'pre')),
  allow_anonymous boolean not null default true,
  posting_enabled boolean not null default true,
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'class') = (class_id is not null)),
  check ((kind in ('students_global', 'teachers', 'parents')) = (school_id is null)),
  check ((kind = 'program') = (program_id is not null)),
  check (kind not in ('program', 'custom') or title is not null),
  check (kind <> 'students_global' or moderation_mode = 'pre')
);
create unique index community_groups_global_unique on public.community_groups (kind, is_demo)
  where kind in ('students_global', 'teachers', 'parents');
create unique index community_groups_school_unique on public.community_groups (school_id) where kind = 'school';
create unique index community_groups_program_unique on public.community_groups (school_id, program_id) where kind = 'program';
create index community_groups_school_idx on public.community_groups (school_id);
create trigger community_groups_updated_at before update on public.community_groups
  for each row execute function private.set_updated_at();

-- Schule und Demo-Kennzeichen werden abgeleitet, nie vom Client gesetzt.
create function private.prepare_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'class' then
    new.school_id := private.class_school(new.class_id);
  end if;
  if new.school_id is not null then
    new.is_demo := private.school_is_demo(new.school_id);
  end if;
  return new;
end;
$$;
create trigger community_groups_prepare before insert or update on public.community_groups
  for each row execute function private.prepare_group();

-- Mitglieder eigener Gruppen (kind = 'custom')
create table public.community_group_members (
  group_id uuid not null references public.community_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index community_group_members_user_idx on public.community_group_members (user_id);

-- -----------------------------------------------------------------------------
-- Beiträge, Kommentare, Reaktionen, Merkliste, Umfragen
-- -----------------------------------------------------------------------------
create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.community_groups (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  category_key text not null references public.community_categories (key),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  is_anonymous boolean not null default false,
  status text not null default 'published'
    check (status in ('pending', 'published', 'rejected', 'hidden', 'removed', 'deleted')),
  pinned_at timestamptz,
  pinned_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  edited_at timestamptz,
  moderated_by uuid references public.profiles (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);
create index community_posts_group_idx on public.community_posts (group_id, status, created_at desc);
create index community_posts_author_idx on public.community_posts (author_id);

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  is_anonymous boolean not null default false,
  status text not null default 'published'
    check (status in ('pending', 'published', 'rejected', 'hidden', 'removed', 'deleted')),
  edited_at timestamptz,
  moderated_by uuid references public.profiles (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);
create index community_comments_post_idx on public.community_comments (post_id, created_at);
create index community_comments_author_idx on public.community_comments (author_id);

-- Nur wertschätzende Reaktionen; eine pro Person und Beitrag. Nur Summen sichtbar.
create table public.community_reactions (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('heart', 'thanks', 'strong', 'idea')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.community_saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.community_posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- „Für mich ausblenden“ (auch für anonyme Beiträge möglich)
create table public.community_post_hides (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.community_posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create function private.valid_poll_options(p_options text[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(array_length(p_options, 1), 0) between 2 and 6
     and array_ndims(p_options) = 1
     and not exists (select 1 from unnest(p_options) o where o is null or char_length(btrim(o)) not between 1 and 80)
     and (select count(distinct lower(btrim(o))) from unnest(p_options) o) = array_length(p_options, 1)
$$;

create table public.community_polls (
  post_id uuid primary key references public.community_posts (id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 2 and 200),
  options text[] not null check (private.valid_poll_options(options)),
  closes_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.community_poll_votes (
  post_id uuid not null references public.community_polls (post_id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  option_index smallint not null check (option_index between 1 and 6),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- -----------------------------------------------------------------------------
-- Regeln, Einschränkungen, Hinweise, Blockieren
-- -----------------------------------------------------------------------------
create table public.community_consents (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  rules_version text not null check (char_length(rules_version) between 1 and 40),
  accepted_at timestamptz not null default now()
);

create table public.community_restrictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  until timestamptz not null,
  reason text not null check (char_length(btrim(reason)) between 10 and 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  lifted_at timestamptz,
  lifted_by uuid references public.profiles (id) on delete set null
);
create index community_restrictions_user_idx on public.community_restrictions (user_id) where lifted_at is null;

create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

-- -----------------------------------------------------------------------------
-- Nachrichten
-- -----------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('class', 'direct', 'group')),
  class_id uuid unique references public.classes (id) on delete cascade,
  school_id uuid references public.schools (id) on delete cascade,
  title text check (char_length(title) between 2 and 80),
  direct_key text unique,
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'class') = (class_id is not null)),
  check ((kind = 'direct') = (direct_key is not null)),
  check (kind <> 'group' or (title is not null and school_id is not null))
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id) where left_at is null;

create table public.conversation_reads (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

-- Keine Löschung durch Nutzer:innen (keine selbstlöschenden Nachrichten);
-- Moderation kann ausblenden.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  status text not null default 'visible' check (status in ('visible', 'hidden')),
  hidden_by uuid references public.profiles (id) on delete set null,
  hidden_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Meldungen, Moderationsprotokoll, Hinweise
-- -----------------------------------------------------------------------------
create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'message')),
  post_id uuid references public.community_posts (id) on delete cascade,
  comment_id uuid references public.community_comments (id) on delete cascade,
  message_id uuid references public.messages (id) on delete cascade,
  group_id uuid references public.community_groups (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  reason text not null check (reason in ('bullying', 'inappropriate', 'personal_data', 'spam', 'other')),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text check (char_length(resolution_note) <= 500),
  handled_by uuid references public.profiles (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, comment_id, message_id) = 1),
  check ((target_type = 'post') = (post_id is not null)),
  check ((target_type = 'comment') = (comment_id is not null)),
  check ((target_type = 'message') = (message_id is not null))
);
create unique index content_reports_open_unique on public.content_reports
  (reporter_id, coalesce(post_id, comment_id, message_id)) where status = 'open';
create index content_reports_open_idx on public.content_reports (status, created_at) where status = 'open';

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in (
    'approve', 'reject', 'hide', 'restore', 'remove', 'pin', 'unpin', 'reveal_author',
    'restrict', 'lift_restriction', 'resolve_report', 'dismiss_report')),
  target_type text check (target_type in ('post', 'comment', 'message', 'user', 'report')),
  target_id uuid,
  target_user_id uuid references public.profiles (id) on delete set null,
  report_id uuid references public.content_reports (id) on delete set null,
  reason text check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);

create table public.community_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('approved', 'rejected', 'hidden', 'removed', 'author_revealed', 'restricted', 'report_handled')),
  target_type text check (target_type in ('post', 'comment', 'message')),
  post_id uuid references public.community_posts (id) on delete set null,
  group_id uuid references public.community_groups (id) on delete set null,
  until timestamptz,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index community_notices_user_idx on public.community_notices (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Hilfsfunktionen
-- -----------------------------------------------------------------------------
create function private.is_global_moderator(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_permission('moderation.manage', null, p_user)
$$;

create function private.account_active(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user and p.access_disabled_at is null)
$$;

-- Schüler:in mit aktiver Mitgliedschaft in einer nicht archivierten Klasse der Schule
create function private.is_active_student_of_school(p_school uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.class_memberships cm
    join public.classes c on c.id = cm.class_id
    where cm.student_id = p_user and cm.status = 'active'
      and c.archived_at is null and c.school_id = p_school
  )
$$;

create function private.can_access_group(p_group uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.community_groups g
    join public.profiles p on p.id = p_user
    left join public.schools s on s.id = g.school_id
    where g.id = p_group
      and g.archived_at is null
      and p.access_disabled_at is null
      and g.is_demo = p.is_demo
      and (g.school_id is null or (s.archived_at is null and s.community_enabled))
      and case g.kind
        when 'class' then
          exists (select 1 from public.classes c where c.id = g.class_id and c.archived_at is null)
          and (private.is_class_teacher(g.class_id, p_user)
               or exists (select 1 from public.class_memberships cm
                           where cm.class_id = g.class_id and cm.student_id = p_user and cm.status = 'active'))
        when 'school' then
          private.is_school_teacher(g.school_id, p_user) or private.is_active_student_of_school(g.school_id, p_user)
        when 'program' then
          private.is_school_teacher(g.school_id, p_user)
          or (private.is_active_student_of_school(g.school_id, p_user)
              and private.has_product_access((select pr.product_id from public.programs pr where pr.id = g.program_id), p_user))
        when 'custom' then
          (g.created_by = p_user and private.is_school_teacher(g.school_id, p_user))
          or exists (
            select 1 from public.community_group_members m
            where m.group_id = g.id and m.user_id = p_user
              and (private.is_school_teacher(g.school_id, p_user) or private.is_active_student_of_school(g.school_id, p_user)))
        when 'students_global' then
          p.account_kind = 'student'
          and exists (
            select 1 from public.class_memberships cm
            join public.classes c on c.id = cm.class_id
            join public.schools sc on sc.id = c.school_id
            where cm.student_id = p_user and cm.status = 'active' and c.archived_at is null
              and sc.archived_at is null and sc.community_enabled)
        when 'teachers' then p.account_kind = 'adult' and private.has_role('teacher', p_user)
        when 'parents' then p.account_kind = 'adult' and private.has_role('parent', p_user)
        else false
      end
  )
$$;

-- Moderation einer Gruppe: Lehrkräfte für Schul-/Klassengruppen, globale
-- Moderator:innen für die übergreifenden Gruppen.
create function private.can_moderate_group(p_group uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.community_groups g
    where g.id = p_group
      and private.account_active(p_user)
      and case
        when g.kind = 'class' then private.is_class_teacher(g.class_id, p_user)
        when g.kind in ('school', 'program') then private.is_school_teacher(g.school_id, p_user)
        when g.kind = 'custom' then g.created_by = p_user and private.is_school_teacher(g.school_id, p_user)
        else private.is_global_moderator(p_user)
      end
  )
$$;

create function private.group_title(p_group uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(g.title,
                  (select c.name from public.classes c where c.id = g.class_id),
                  (select s.name from public.schools s where s.id = g.school_id))
  from public.community_groups g where g.id = p_group
$$;

create function private.community_rules_version()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select a.value #>> '{}' from public.app_settings a where a.key = 'community.rules_version'), 'draft')
$$;

create function private.has_community_consent(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.community_consents c
    where c.user_id = p_user and c.rules_version = private.community_rules_version()
  )
$$;

create function private.restricted_until(p_user uuid default auth.uid())
returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(r.until) from public.community_restrictions r
  where r.user_id = p_user and r.lifted_at is null and r.until > now()
$$;

-- Schreiben in Community/Nachrichten: angemeldet, aktiv, Regeln bestätigt, nicht eingeschränkt.
create function private.assert_can_write()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.has_community_consent() then
    raise exception 'community rules not accepted' using errcode = 'RS428';
  end if;
  if private.restricted_until() is not null then
    raise exception 'restricted' using errcode = 'RS423';
  end if;
end;
$$;

create function private.is_blocked_by(p_author uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks b where b.blocker_id = p_user and b.blocked_id = p_author)
$$;

-- 1:1-Nachrichten erlaubt? (siehe freigegebene Entscheidung oben)
create function private.can_direct_message(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_a <> p_b
    and exists (
      select 1 from public.profiles pa, public.profiles pb
      where pa.id = p_a and pb.id = p_b
        and pa.access_disabled_at is null and pb.access_disabled_at is null
        and pa.is_demo = pb.is_demo
        and pa.account_kind = pb.account_kind)
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = p_a and b.blocked_id = p_b) or (b.blocker_id = p_b and b.blocked_id = p_a))
    and (
      -- Schüler:innen derselben aktiven Klasse
      exists (
        select 1 from public.class_memberships ma
        join public.class_memberships mb on mb.class_id = ma.class_id
        join public.classes c on c.id = ma.class_id
        join public.schools s on s.id = c.school_id
        where ma.student_id = p_a and mb.student_id = p_b
          and ma.status = 'active' and mb.status = 'active'
          and c.archived_at is null and s.archived_at is null
          and s.messaging_enabled and s.student_direct_messages_enabled)
      -- Lehrkräfte derselben Schule
      or exists (
        select 1 from public.school_memberships a
        join public.school_memberships b on b.school_id = a.school_id
        join public.schools s on s.id = a.school_id
        where a.user_id = p_a and b.user_id = p_b
          and a.member_role = 'teacher' and b.member_role = 'teacher'
          and a.status = 'active' and b.status = 'active'
          and s.archived_at is null and s.messaging_enabled
          and private.has_role('teacher', p_a) and private.has_role('teacher', p_b))
      -- Eltern ↔ Lehrkraft einer aktiven Klasse des eigenen Kindes
      or exists (
        select 1 from public.parent_student_links l
        join public.class_memberships cm on cm.student_id = l.student_id and cm.status = 'active'
        join public.classes c on c.id = cm.class_id and c.archived_at is null
        join public.schools s on s.id = c.school_id and s.archived_at is null and s.messaging_enabled
        join public.class_teachers ct on ct.class_id = c.id
        where l.status = 'active'
          and ((l.parent_id = p_a and ct.teacher_id = p_b and private.has_role('parent', p_a)
                and private.is_school_teacher(c.school_id, p_b))
            or (l.parent_id = p_b and ct.teacher_id = p_a and private.has_role('parent', p_b)
                and private.is_school_teacher(c.school_id, p_a))))
    )
$$;

create function private.can_read_conversation(p_conversation uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations c
    join public.profiles p on p.id = p_user
    where c.id = p_conversation
      and p.access_disabled_at is null
      and c.is_demo = p.is_demo
      and case c.kind
        when 'class' then
          exists (
            select 1 from public.classes cl join public.schools s on s.id = cl.school_id
            where cl.id = c.class_id and cl.archived_at is null and s.archived_at is null and s.messaging_enabled)
          and (private.is_class_teacher(c.class_id, p_user)
               or exists (select 1 from public.class_memberships cm
                           where cm.class_id = c.class_id and cm.student_id = p_user and cm.status = 'active'))
        else exists (
          select 1 from public.conversation_members m
          where m.conversation_id = c.id and m.user_id = p_user and m.left_at is null)
      end
  )
$$;

create function private.can_send_message(p_conversation uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select private.can_read_conversation(p_conversation, p_user)
    and exists (
      select 1 from public.conversations c
      where c.id = p_conversation
        and case c.kind
          when 'class' then true
          when 'direct' then exists (
            select 1 from public.conversation_members m
            where m.conversation_id = c.id and m.user_id <> p_user and m.left_at is null
              and private.can_direct_message(p_user, m.user_id))
          when 'group' then private.is_school_teacher(c.school_id, p_user)
            and exists (select 1 from public.schools s where s.id = c.school_id and s.messaging_enabled and s.archived_at is null)
          else false
        end)
$$;

-- Begegnen sich zwei Personen in einem gemeinsamen Raum? (Voraussetzung zum Blockieren)
create function private.shares_space(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
      select 1 from public.conversation_members ma
      join public.conversation_members mb on mb.conversation_id = ma.conversation_id
      where ma.user_id = p_a and mb.user_id = p_b)
    or exists (
      select 1 from public.conversations c
      where c.kind = 'class'
        and c.class_id in (
          select cm.class_id from public.class_memberships cm where cm.student_id = p_a and cm.status = 'active'
          union select ct.class_id from public.class_teachers ct where ct.teacher_id = p_a)
        and private.can_read_conversation(c.id, p_a) and private.can_read_conversation(c.id, p_b))
    or exists (
      select 1 from public.community_groups g
      where g.archived_at is null
        and private.can_access_group(g.id, p_a) and private.can_access_group(g.id, p_b))
$$;

-- Darf p_user eine Meldung bearbeiten?
create function private.can_handle_report(p_report uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.content_reports r
    left join public.conversations c on c.id = r.conversation_id
    where r.id = p_report
      and private.account_active(p_user)
      and (private.is_global_moderator(p_user)
           or (r.group_id is not null and private.can_moderate_group(r.group_id, p_user))
           or (c.kind = 'class' and private.is_class_teacher(c.class_id, p_user)))
  )
$$;

create function private.notify(p_user uuid, p_kind text, p_target_type text, p_post uuid, p_group uuid, p_until timestamptz default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.community_notices (user_id, kind, target_type, post_id, group_id, until)
  values (p_user, p_kind, p_target_type, p_post, p_group, p_until)
$$;

-- -----------------------------------------------------------------------------
-- Automatisch angelegte Gruppen und Klassenchats
-- -----------------------------------------------------------------------------
create function private.create_school_spaces() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.community_groups (kind, school_id) values ('school', new.id);
  return new;
end;
$$;
create trigger schools_community after insert on public.schools
  for each row execute function private.create_school_spaces();

create function private.create_class_spaces() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.community_groups (kind, class_id) values ('class', new.id);
  insert into public.conversations (kind, class_id, school_id, is_demo)
  values ('class', new.id, new.school_id, private.school_is_demo(new.school_id));
  return new;
end;
$$;
create trigger classes_community after insert on public.classes
  for each row execute function private.create_class_spaces();

-- Bestand
insert into public.community_groups (kind, school_id) select 'school', s.id from public.schools s;
insert into public.community_groups (kind, class_id) select 'class', c.id from public.classes c;
insert into public.conversations (kind, class_id, school_id, is_demo)
select 'class', c.id, c.school_id, s.is_demo from public.classes c join public.schools s on s.id = c.school_id;

-- Übergreifende Gruppen, getrennt für echte und Demo-Konten
insert into public.community_groups (kind, moderation_mode, allow_anonymous, is_demo)
select k.kind, k.mode, k.anon, d.demo
from (values ('students_global', 'pre', true), ('teachers', 'post', false), ('parents', 'post', true))
       as k (kind, mode, anon)
cross join (values (false), (true)) as d (demo);

-- -----------------------------------------------------------------------------
-- Lesesichten (intern, ohne SECURITY DEFINER, damit Bedingungen eingebettet werden)
-- Werden nur aus SECURITY-DEFINER-RPCs mit search_path = '' aufgerufen.
-- -----------------------------------------------------------------------------
create function private.visible_posts(p_user uuid)
returns table (
  id uuid, group_id uuid, category_key text, body text, is_anonymous boolean,
  author_id uuid, author_name text, author_kind text, is_mine boolean, status text,
  pinned_at timestamptz, edited_at timestamptz, created_at timestamptz,
  comment_count bigint, reactions jsonb, my_reaction text, saved boolean, poll jsonb
) language sql stable as $$
  select po.id, po.group_id, po.category_key, po.body, po.is_anonymous,
    case when po.is_anonymous then null else po.author_id end,
    case when po.is_anonymous then null else pr.display_name end,
    case when po.is_anonymous then null else pr.account_kind end,
    po.author_id = p_user,
    po.status, po.pinned_at, po.edited_at, coalesce(po.published_at, po.created_at),
    (select count(*) from public.community_comments cc
      where cc.post_id = po.id and cc.status = 'published'
        and not (not cc.is_anonymous and exists (
          select 1 from public.user_blocks b where b.blocker_id = p_user and b.blocked_id = cc.author_id))),
    coalesce((select jsonb_object_agg(x.kind, x.n)
                from (select r.kind, count(*) as n from public.community_reactions r
                       where r.post_id = po.id group by r.kind) x), '{}'::jsonb),
    (select r.kind from public.community_reactions r where r.post_id = po.id and r.user_id = p_user),
    exists (select 1 from public.community_saves s where s.post_id = po.id and s.user_id = p_user),
    (select jsonb_build_object(
        'question', pl.question,
        'options', to_jsonb(pl.options),
        'counts', (select jsonb_agg(coalesce(v.n, 0) order by i.idx)
                     from generate_subscripts(pl.options, 1) as i (idx)
                     left join (select pv.option_index, count(*) as n from public.community_poll_votes pv
                                 where pv.post_id = pl.post_id group by pv.option_index) v
                       on v.option_index = i.idx),
        'myVote', (select pv.option_index from public.community_poll_votes pv
                    where pv.post_id = pl.post_id and pv.user_id = p_user),
        'closesAt', pl.closes_at,
        'closed', pl.closes_at is not null and pl.closes_at <= now())
       from public.community_polls pl where pl.post_id = po.id)
  from public.community_posts po
  join public.profiles pr on pr.id = po.author_id
  where (po.status = 'published' or (po.author_id = p_user and po.status = 'pending'))
    and not exists (select 1 from public.community_post_hides h where h.user_id = p_user and h.post_id = po.id)
    and not (not po.is_anonymous and exists (
      select 1 from public.user_blocks b where b.blocker_id = p_user and b.blocked_id = po.author_id))
$$;

-- -----------------------------------------------------------------------------
-- RPCs: Status, Regeln, Gruppen
-- -----------------------------------------------------------------------------
create function public.accept_community_rules()
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.community_consents (user_id, rules_version, accepted_at)
  values (auth.uid(), private.community_rules_version(), now())
  on conflict (user_id) do update set rules_version = excluded.rules_version, accepted_at = excluded.accepted_at;
end;
$$;

create function public.my_groups(p_group uuid default null)
returns table (
  id uuid, kind text, title text, school_name text, description text, moderation_mode text,
  allow_anonymous boolean, posting_enabled boolean, can_moderate boolean,
  post_count bigint, last_activity_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select g.id, g.kind, private.group_title(g.id), s.name, g.description, g.moderation_mode,
    g.allow_anonymous, g.posting_enabled, private.can_moderate_group(g.id),
    (select count(*) from public.community_posts p where p.group_id = g.id and p.status = 'published'),
    (select max(coalesce(p.published_at, p.created_at)) from public.community_posts p
      where p.group_id = g.id and p.status = 'published')
  from public.community_groups g
  left join public.schools s on s.id = g.school_id
  where (p_group is null or g.id = p_group)
    and (g.school_id is null or g.school_id in (
          select m.school_id from public.school_memberships m where m.user_id = auth.uid() and m.status = 'active'
          union
          select c.school_id from public.class_memberships cm join public.classes c on c.id = cm.class_id
           where cm.student_id = auth.uid() and cm.status = 'active'))
    and private.can_access_group(g.id)
  order by array_position(array['class', 'school', 'program', 'custom', 'students_global', 'teachers', 'parents'], g.kind),
           private.group_title(g.id)
$$;

create function public.group_feed(
  p_group uuid, p_category text default null, p_before timestamptz default null, p_limit integer default 20
) returns table (
  id uuid, group_id uuid, category_key text, body text, is_anonymous boolean,
  author_id uuid, author_name text, author_kind text, is_mine boolean, status text,
  pinned_at timestamptz, edited_at timestamptz, created_at timestamptz,
  comment_count bigint, reactions jsonb, my_reaction text, saved boolean, poll jsonb
) language sql stable security definer set search_path = '' as $$
  select v.* from private.visible_posts(auth.uid()) v
  where v.group_id = p_group
    and private.can_access_group(p_group)
    and (p_category is null or v.category_key = p_category)
    and (p_before is null or (v.pinned_at is null and v.created_at < p_before))
  order by (v.pinned_at is not null) desc, v.pinned_at desc nulls last, v.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

create function public.post_detail(p_post uuid)
returns table (
  id uuid, group_id uuid, category_key text, body text, is_anonymous boolean,
  author_id uuid, author_name text, author_kind text, is_mine boolean, status text,
  pinned_at timestamptz, edited_at timestamptz, created_at timestamptz,
  comment_count bigint, reactions jsonb, my_reaction text, saved boolean, poll jsonb
) language sql stable security definer set search_path = '' as $$
  select v.* from private.visible_posts(auth.uid()) v
  where v.id = p_post and private.can_access_group(v.group_id)
$$;

create function public.saved_posts()
returns table (
  id uuid, group_id uuid, category_key text, body text, is_anonymous boolean,
  author_id uuid, author_name text, author_kind text, is_mine boolean, status text,
  pinned_at timestamptz, edited_at timestamptz, created_at timestamptz,
  comment_count bigint, reactions jsonb, my_reaction text, saved boolean, poll jsonb
) language sql stable security definer set search_path = '' as $$
  select v.* from private.visible_posts(auth.uid()) v
  where v.id in (select s.post_id from public.community_saves s where s.user_id = auth.uid())
    and private.can_access_group(v.group_id)
  order by v.created_at desc
  limit 100
$$;

create function public.post_comments(p_post uuid)
returns table (
  id uuid, body text, is_anonymous boolean, author_id uuid, author_name text, author_kind text,
  is_mine boolean, status text, edited_at timestamptz, created_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select c.id, c.body, c.is_anonymous,
    case when c.is_anonymous then null else c.author_id end,
    case when c.is_anonymous then null else pr.display_name end,
    case when c.is_anonymous then null else pr.account_kind end,
    c.author_id = auth.uid(), c.status, c.edited_at, c.created_at
  from public.community_comments c
  join public.community_posts p on p.id = c.post_id
  join public.profiles pr on pr.id = c.author_id
  where c.post_id = p_post
    and p.status = 'published'
    and private.can_access_group(p.group_id)
    and (c.status = 'published' or (c.author_id = auth.uid() and c.status = 'pending'))
    and not (not c.is_anonymous and private.is_blocked_by(c.author_id))
  order by c.created_at
  limit 500
$$;

-- -----------------------------------------------------------------------------
-- RPCs: Beiträge, Kommentare, Reaktionen, Umfragen
-- -----------------------------------------------------------------------------
create function public.create_post(
  p_group uuid, p_category text, p_body text, p_anonymous boolean default false,
  p_poll_question text default null, p_poll_options text[] default null, p_poll_days integer default null
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  g public.community_groups;
  v_id uuid;
  v_status text;
  v_mod boolean;
begin
  perform private.assert_can_write();
  select * into g from public.community_groups where id = p_group;
  if g.id is null or not private.can_access_group(p_group) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_mod := private.can_moderate_group(p_group);
  if not g.posting_enabled and not v_mod then
    raise exception 'posting disabled' using errcode = '42501';
  end if;
  if coalesce(p_anonymous, false) and not g.allow_anonymous then
    raise exception 'anonymous posts not allowed' using errcode = '22023';
  end if;
  if not exists (select 1 from public.community_categories c where c.key = p_category and c.active) then
    raise exception 'unknown category' using errcode = '22023';
  end if;
  if p_poll_days is not null and p_poll_days not between 1 and 30 then
    raise exception 'invalid poll duration' using errcode = '22023';
  end if;
  if not private.hit_rate_limit('community_post', auth.uid()::text, 10, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;

  v_status := case when g.moderation_mode = 'pre' and not v_mod then 'pending' else 'published' end;
  insert into public.community_posts (group_id, author_id, category_key, body, is_anonymous, status, published_at)
  values (p_group, auth.uid(), p_category, btrim(p_body), coalesce(p_anonymous, false), v_status,
          case when v_status = 'published' then now() end)
  returning id into v_id;

  if p_poll_question is not null then
    insert into public.community_polls (post_id, question, options, closes_at)
    values (v_id, btrim(p_poll_question), (select array_agg(btrim(o)) from unnest(p_poll_options) o),
            case when p_poll_days is not null then now() + make_interval(days => p_poll_days) end);
  end if;
  return jsonb_build_object('id', v_id, 'status', v_status);
end;
$$;

create function public.update_post(p_post uuid, p_body text, p_category text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  p public.community_posts;
  g public.community_groups;
  v_status text;
begin
  perform private.assert_can_write();
  select * into p from public.community_posts where id = p_post;
  if p.id is null or p.author_id <> auth.uid() or p.status not in ('pending', 'published')
     or not private.can_access_group(p.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into g from public.community_groups where id = p.group_id;
  if not exists (select 1 from public.community_categories c where c.key = p_category and c.active) then
    raise exception 'unknown category' using errcode = '22023';
  end if;
  if not private.hit_rate_limit('community_edit', auth.uid()::text, 30, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  -- In vorab moderierten Gruppen muss eine Änderung erneut freigegeben werden.
  v_status := case when g.moderation_mode = 'pre' and not private.can_moderate_group(g.id) then 'pending' else p.status end;
  update public.community_posts
     set body = btrim(p_body), category_key = p_category, edited_at = now(), status = v_status
   where id = p_post;
  return jsonb_build_object('id', p_post, 'status', v_status);
end;
$$;

create function public.delete_post(p_post uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.community_posts set status = 'deleted', pinned_at = null
   where id = p_post and author_id = auth.uid() and status in ('pending', 'published', 'hidden');
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

create function public.create_comment(p_post uuid, p_body text, p_anonymous boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  p public.community_posts;
  g public.community_groups;
  v_id uuid;
  v_status text;
begin
  perform private.assert_can_write();
  select * into p from public.community_posts where id = p_post;
  if p.id is null or p.status <> 'published' or not private.can_access_group(p.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into g from public.community_groups where id = p.group_id;
  if coalesce(p_anonymous, false) and not g.allow_anonymous then
    raise exception 'anonymous posts not allowed' using errcode = '22023';
  end if;
  if (select count(*) from public.community_comments c where c.post_id = p_post) >= 500 then
    raise exception 'comment limit' using errcode = 'RS429';
  end if;
  if not private.hit_rate_limit('community_comment', auth.uid()::text, 30, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  v_status := case when g.moderation_mode = 'pre' and not private.can_moderate_group(g.id) then 'pending' else 'published' end;
  insert into public.community_comments (post_id, author_id, body, is_anonymous, status)
  values (p_post, auth.uid(), btrim(p_body), coalesce(p_anonymous, false), v_status)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'status', v_status);
end;
$$;

create function public.delete_comment(p_comment uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.community_comments set status = 'deleted'
   where id = p_comment and author_id = auth.uid() and status in ('pending', 'published', 'hidden');
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

create function private.assert_post_readable(p_post uuid)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_group uuid;
begin
  select group_id into v_group from public.community_posts where id = p_post and status = 'published';
  if v_group is null or not private.can_access_group(v_group) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return v_group;
end;
$$;

create function public.set_reaction(p_post uuid, p_kind text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_post_readable(p_post);
  if p_kind is null then
    delete from public.community_reactions where post_id = p_post and user_id = auth.uid();
    return;
  end if;
  if p_kind not in ('heart', 'thanks', 'strong', 'idea') then
    raise exception 'invalid reaction' using errcode = '22023';
  end if;
  insert into public.community_reactions (post_id, user_id, kind) values (p_post, auth.uid(), p_kind)
  on conflict (post_id, user_id) do update set kind = excluded.kind, created_at = now();
end;
$$;

create function public.toggle_save(p_post uuid)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_post_readable(p_post);
  delete from public.community_saves where post_id = p_post and user_id = auth.uid();
  if found then
    return false;
  end if;
  insert into public.community_saves (user_id, post_id) values (auth.uid(), p_post);
  return true;
end;
$$;

create function public.hide_post(p_post uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.assert_post_readable(p_post);
  insert into public.community_post_hides (user_id, post_id) values (auth.uid(), p_post)
  on conflict do nothing;
end;
$$;

create function public.vote_poll(p_post uuid, p_option integer)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare pl public.community_polls;
begin
  perform private.assert_post_readable(p_post);
  select * into pl from public.community_polls where post_id = p_post;
  if pl.post_id is null or (pl.closes_at is not null and pl.closes_at <= now()) then
    raise exception 'poll closed' using errcode = '42501';
  end if;
  if p_option is null or p_option not between 1 and array_length(pl.options, 1) then
    raise exception 'invalid option' using errcode = '22023';
  end if;
  insert into public.community_poll_votes (post_id, user_id, option_index) values (p_post, auth.uid(), p_option)
  on conflict (post_id, user_id) do update set option_index = excluded.option_index, created_at = now();
end;
$$;

-- -----------------------------------------------------------------------------
-- RPCs: Melden, Blockieren, Hinweise
-- -----------------------------------------------------------------------------
create function public.report_content(p_type text, p_id uuid, p_reason text, p_note text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_author uuid;
  v_group uuid;
  v_conv uuid;
  v_id uuid;
begin
  if auth.uid() is null or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_type = 'post' then
    select author_id, group_id into v_author, v_group from public.community_posts
     where id = p_id and status = 'published';
    if v_group is null or not private.can_access_group(v_group) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  elsif p_type = 'comment' then
    select c.author_id, p.group_id into v_author, v_group
      from public.community_comments c join public.community_posts p on p.id = c.post_id
     where c.id = p_id and c.status = 'published' and p.status = 'published';
    if v_group is null or not private.can_access_group(v_group) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  elsif p_type = 'message' then
    select sender_id, conversation_id into v_author, v_conv from public.messages
     where id = p_id and status = 'visible';
    if v_conv is null or not private.can_read_conversation(v_conv) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  else
    raise exception 'invalid type' using errcode = '22023';
  end if;
  if v_author = auth.uid() then
    raise exception 'cannot report own content' using errcode = '22023';
  end if;

  select id into v_id from public.content_reports
   where reporter_id = auth.uid() and status = 'open' and coalesce(post_id, comment_id, message_id) = p_id;
  if v_id is not null then
    return v_id;
  end if;
  if not private.hit_rate_limit('content_report', auth.uid()::text, 20, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.content_reports (reporter_id, target_type, post_id, comment_id, message_id,
                                      group_id, conversation_id, reason, note)
  values (auth.uid(), p_type,
          case when p_type = 'post' then p_id end,
          case when p_type = 'comment' then p_id end,
          case when p_type = 'message' then p_id end,
          v_group, v_conv, p_reason, nullif(btrim(coalesce(p_note, '')), ''))
  returning id into v_id;
  perform private.audit('community.report', 'content_reports', v_id, null,
                        jsonb_build_object('type', p_type, 'reason', p_reason));
  return v_id;
end;
$$;

create function public.block_user(p_user uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_user is null or p_user = auth.uid() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.shares_space(auth.uid(), p_user) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.hit_rate_limit('user_block', auth.uid()::text, 30, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
end;
$$;

create function public.unblock_user(p_user uuid)
returns void language sql volatile security definer set search_path = '' as $$
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = p_user
$$;

create function public.my_blocks()
returns table (user_id uuid, display_name text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.blocked_id, p.display_name, b.created_at
  from public.user_blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc
$$;

create function public.my_notices()
returns table (id uuid, kind text, target_type text, post_id uuid, group_id uuid, group_title text,
               until timestamptz, created_at timestamptz, read_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.id, n.kind, n.target_type, n.post_id, n.group_id, private.group_title(n.group_id),
         n.until, n.created_at, n.read_at
  from public.community_notices n
  where n.user_id = auth.uid()
  order by n.created_at desc
  limit 50
$$;

create function public.mark_notices_read()
returns void language sql volatile security definer set search_path = '' as $$
  update public.community_notices set read_at = now() where user_id = auth.uid() and read_at is null
$$;

-- -----------------------------------------------------------------------------
-- RPCs: Moderation
-- -----------------------------------------------------------------------------
create function private.target_has_open_report(p_type text, p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.content_reports r
    where r.status = 'open' and r.target_type = p_type and coalesce(r.post_id, r.comment_id, r.message_id) = p_id)
$$;

create function public.moderate_content(p_type text, p_id uuid, p_action text, p_reason text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_group uuid;
  v_author uuid;
  v_status text;
  v_post uuid;
  v_new text;
  v_school uuid;
begin
  if auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_type = 'post' then
    select group_id, author_id, status, id into v_group, v_author, v_status, v_post
      from public.community_posts where id = p_id;
  elsif p_type = 'comment' then
    select p.group_id, c.author_id, c.status, c.post_id into v_group, v_author, v_status, v_post
      from public.community_comments c join public.community_posts p on p.id = c.post_id where c.id = p_id;
  else
    raise exception 'invalid type' using errcode = '22023';
  end if;
  if v_group is null
     or not (private.can_moderate_group(v_group)
             or (private.is_global_moderator() and private.target_has_open_report(p_type, p_id))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_reason is not null and char_length(p_reason) > 500 then
    raise exception 'reason too long' using errcode = '22023';
  end if;

  v_new := case
    when p_action = 'approve' and v_status = 'pending' then 'published'
    when p_action = 'reject' and v_status = 'pending' then 'rejected'
    when p_action = 'hide' and v_status = 'published' then 'hidden'
    when p_action = 'restore' and v_status = 'hidden' then 'published'
    when p_action = 'remove' and v_status in ('pending', 'published', 'hidden') then 'removed'
    when p_action in ('pin', 'unpin') and p_type = 'post' and v_status = 'published' then v_status
  end;
  if v_new is null then
    raise exception 'invalid action' using errcode = '22023';
  end if;

  if p_action = 'pin' then
    if (select count(*) from public.community_posts
         where group_id = v_group and pinned_at is not null and status = 'published' and id <> p_id) >= 3 then
      raise exception 'pin limit' using errcode = 'RS429';
    end if;
    update public.community_posts set pinned_at = now(), pinned_by = auth.uid() where id = p_id;
  elsif p_action = 'unpin' then
    update public.community_posts set pinned_at = null, pinned_by = null where id = p_id;
  elsif p_type = 'post' then
    update public.community_posts
       set status = v_new, moderated_by = auth.uid(), moderated_at = now(),
           published_at = case when p_action = 'approve' then now() else published_at end,
           pinned_at = case when v_new = 'published' then pinned_at end
     where id = p_id;
  else
    update public.community_comments
       set status = v_new, moderated_by = auth.uid(), moderated_at = now()
     where id = p_id;
  end if;

  insert into public.moderation_actions (actor_id, action, target_type, target_id, target_user_id, reason)
  values (auth.uid(), p_action, p_type, p_id, v_author, nullif(btrim(coalesce(p_reason, '')), ''));
  select school_id into v_school from public.community_groups where id = v_group;
  perform private.audit('community.moderate', case when p_type = 'post' then 'community_posts' else 'community_comments' end,
                        p_id, v_school, jsonb_build_object('action', p_action));
  -- Moderationshinweis an die verfassende Person
  if p_action in ('approve', 'reject', 'hide', 'remove') then
    perform private.notify(v_author,
      case p_action when 'approve' then 'approved' when 'reject' then 'rejected'
                    when 'hide' then 'hidden' else 'removed' end,
      p_type, v_post, v_group);
  end if;
end;
$$;

create function public.moderate_message(p_message uuid, p_action text, p_reason text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.messages;
  c public.conversations;
begin
  select * into m from public.messages where id = p_message;
  select * into c from public.conversations where id = m.conversation_id;
  if m.id is null or auth.uid() is null
     or not ((c.kind = 'class' and private.is_class_teacher(c.class_id))
             or (private.is_global_moderator() and private.target_has_open_report('message', p_message))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_action = 'hide' and m.status = 'visible' then
    update public.messages set status = 'hidden', hidden_by = auth.uid(), hidden_at = now() where id = p_message;
    perform private.notify(m.sender_id, 'hidden', 'message', null, null);
  elsif p_action = 'restore' and m.status = 'hidden' then
    update public.messages set status = 'visible', hidden_by = null, hidden_at = null where id = p_message;
  else
    raise exception 'invalid action' using errcode = '22023';
  end if;
  insert into public.moderation_actions (actor_id, action, target_type, target_id, target_user_id, reason)
  values (auth.uid(), p_action, 'message', p_message, m.sender_id, nullif(btrim(coalesce(p_reason, '')), ''));
  perform private.audit('community.moderate', 'messages', p_message, c.school_id, jsonb_build_object('action', p_action));
end;
$$;

create function public.moderation_queue()
returns table (
  target_type text, id uuid, post_id uuid, group_id uuid, group_kind text, group_title text,
  body text, is_anonymous boolean, author_name text, created_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select * from (
    select 'post'::text, p.id, p.id, p.group_id, g.kind, private.group_title(g.id), p.body, p.is_anonymous,
      case when p.is_anonymous then null else pr.display_name end, p.created_at
    from public.community_posts p
    join public.community_groups g on g.id = p.group_id
    join public.profiles pr on pr.id = p.author_id
    where p.status = 'pending' and private.can_moderate_group(p.group_id)
    union all
    select 'comment'::text, c.id, c.post_id, p.group_id, g.kind, private.group_title(g.id), c.body, c.is_anonymous,
      case when c.is_anonymous then null else pr.display_name end, c.created_at
    from public.community_comments c
    join public.community_posts p on p.id = c.post_id
    join public.community_groups g on g.id = p.group_id
    join public.profiles pr on pr.id = c.author_id
    where c.status = 'pending' and p.status = 'published' and private.can_moderate_group(p.group_id)
  ) q
  order by 10
  limit 200
$$;

create function public.moderation_reports()
returns table (
  report_id uuid, target_type text, target_id uuid, post_id uuid, group_id uuid, group_kind text,
  context_title text, conversation_kind text, body text, target_status text, is_anonymous boolean,
  author_name text, reason text, note text, created_at timestamptz, same_target_reports bigint, can_reveal boolean
) language sql stable security definer set search_path = '' as $$
  select r.id, r.target_type, coalesce(r.post_id, r.comment_id, r.message_id),
    coalesce(r.post_id, cm.post_id), r.group_id, g.kind,
    coalesce(private.group_title(r.group_id), cv.title, cl.name),
    cv.kind,
    coalesce(p.body, cm.body, m.body),
    coalesce(p.status, cm.status, m.status),
    coalesce(p.is_anonymous, cm.is_anonymous, false),
    case when coalesce(p.is_anonymous, cm.is_anonymous, false) then null else au.display_name end,
    r.reason, r.note, r.created_at,
    (select count(*) from public.content_reports r2
      where r2.status = 'open' and coalesce(r2.post_id, r2.comment_id, r2.message_id)
                                   = coalesce(r.post_id, r.comment_id, r.message_id)),
    coalesce(p.is_anonymous, cm.is_anonymous, false) and private.is_global_moderator()
  from public.content_reports r
  left join public.community_posts p on p.id = r.post_id
  left join public.community_comments cm on cm.id = r.comment_id
  left join public.messages m on m.id = r.message_id
  left join public.community_groups g on g.id = r.group_id
  left join public.conversations cv on cv.id = r.conversation_id
  left join public.classes cl on cl.id = cv.class_id
  left join public.profiles au on au.id = coalesce(p.author_id, cm.author_id, m.sender_id)
  where r.status = 'open' and private.can_handle_report(r.id)
  order by r.created_at
  limit 200
$$;

create function public.resolve_report(p_report uuid, p_status text, p_action text default 'none', p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.content_reports;
  v_target uuid;
begin
  select * into r from public.content_reports where id = p_report and status = 'open';
  if r.id is null or not private.can_handle_report(p_report) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status not in ('resolved', 'dismissed') or p_action not in ('none', 'hide', 'remove')
     or (p_status = 'dismissed' and p_action <> 'none') then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  v_target := coalesce(r.post_id, r.comment_id, r.message_id);
  if p_action <> 'none' then
    if r.target_type = 'message' then
      if exists (select 1 from public.messages where id = v_target and status = 'visible') then
        perform public.moderate_message(v_target, 'hide', p_note);
      end if;
    elsif not exists (
      select 1 from public.community_posts where id = v_target and status = 'hidden' and p_action = 'hide'
      union all
      select 1 from public.community_comments where id = v_target and status = 'hidden' and p_action = 'hide') then
      perform public.moderate_content(r.target_type, v_target, p_action, p_note);
    end if;
  end if;

  -- Notify reporters, then close all open reports on the same content.
  insert into public.community_notices (user_id, kind, target_type, group_id)
  select cr.reporter_id, 'report_handled', cr.target_type, cr.group_id
    from public.content_reports cr
   where cr.status = 'open' and coalesce(cr.post_id, cr.comment_id, cr.message_id) = v_target;
  update public.content_reports
     set status = p_status, handled_by = auth.uid(), handled_at = now(),
         resolution_note = nullif(btrim(coalesce(p_note, '')), '')
   where status = 'open' and coalesce(post_id, comment_id, message_id) = v_target;

  insert into public.moderation_actions (actor_id, action, target_type, target_id, report_id, reason)
  values (auth.uid(), case when p_status = 'resolved' then 'resolve_report' else 'dismiss_report' end,
          'report', p_report, p_report, nullif(btrim(coalesce(p_note, '')), ''));
  perform private.audit('community.report_' || p_status, 'content_reports', p_report, null,
                        jsonb_build_object('action', p_action));
end;
$$;

-- Urheberschaft eines anonymen Beitrags/Kommentars aufdecken: nur Moderator:innen
-- mit moderation.manage, nur bei offener Meldung, nur mit Begründung; protokolliert;
-- die verfassende Person erhält einen Hinweis.
create function public.reveal_author(p_report uuid, p_reason text)
returns table (user_id uuid, display_name text, account_kind text, schools text[])
language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.content_reports;
  v_author uuid;
  v_anon boolean;
  v_post uuid;
begin
  select * into r from public.content_reports cr where cr.id = p_report and cr.status = 'open';
  if r.id is null or not private.is_global_moderator() or not private.account_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 10 and 500 then
    raise exception 'reason required' using errcode = '22023';
  end if;
  if r.target_type = 'post' then
    select p.author_id, p.is_anonymous, p.id into v_author, v_anon, v_post from public.community_posts p where p.id = r.post_id;
  elsif r.target_type = 'comment' then
    select c.author_id, c.is_anonymous, c.post_id into v_author, v_anon, v_post from public.community_comments c where c.id = r.comment_id;
  end if;
  if not coalesce(v_anon, false) then
    raise exception 'not anonymous' using errcode = '22023';
  end if;
  if not private.hit_rate_limit('reveal_author', auth.uid()::text, 20, 86400) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;

  insert into public.moderation_actions (actor_id, action, target_type, target_id, target_user_id, report_id, reason)
  values (auth.uid(), 'reveal_author', r.target_type, coalesce(r.post_id, r.comment_id), v_author, p_report, btrim(p_reason));
  perform private.audit('community.reveal_author', 'content_reports', p_report, null,
                        jsonb_build_object('target_type', r.target_type));
  perform private.notify(v_author, 'author_revealed', r.target_type, v_post, r.group_id);

  return query
    select pr.id, pr.display_name, pr.account_kind,
      coalesce((select array_agg(distinct s.name order by s.name)
                  from public.schools s
                 where s.id in (select m.school_id from public.school_memberships m where m.user_id = pr.id and m.status = 'active'
                                union
                                select c.school_id from public.class_memberships cm join public.classes c on c.id = cm.class_id
                                 where cm.student_id = pr.id and cm.status = 'active')), '{}')
    from public.profiles pr where pr.id = v_author;
end;
$$;

-- Vorübergehende Einschränkung (kein Posten, Kommentieren, Senden), höchstens 30 Tage.
create function public.restrict_user(p_user uuid, p_days integer, p_reason text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid; v_until timestamptz;
begin
  if auth.uid() is null or p_user = auth.uid() or not private.account_active()
     or not (private.is_global_moderator()
             or exists (select 1 from public.class_memberships cm
                         where cm.student_id = p_user and cm.status = 'active'
                           and private.is_class_teacher(cm.class_id))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_days is null or p_days not between 1 and 30 then
    raise exception 'invalid duration' using errcode = '22023';
  end if;
  v_until := now() + make_interval(days => p_days);
  insert into public.community_restrictions (user_id, until, reason, created_by)
  values (p_user, v_until, btrim(p_reason), auth.uid())
  returning id into v_id;
  insert into public.moderation_actions (actor_id, action, target_type, target_id, target_user_id, reason)
  values (auth.uid(), 'restrict', 'user', p_user, p_user, btrim(p_reason));
  perform private.audit('community.restrict', 'community_restrictions', v_id, null, jsonb_build_object('days', p_days));
  perform private.notify(p_user, 'restricted', null, null, null, v_until);
  return v_id;
end;
$$;

create function public.lift_restriction(p_restriction uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid;
begin
  select user_id into v_user from public.community_restrictions
   where id = p_restriction and lifted_at is null
     and (created_by = auth.uid() or private.is_global_moderator());
  if v_user is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.community_restrictions set lifted_at = now(), lifted_by = auth.uid() where id = p_restriction;
  insert into public.moderation_actions (actor_id, action, target_type, target_id, target_user_id)
  values (auth.uid(), 'lift_restriction', 'user', v_user, v_user);
  perform private.audit('community.lift_restriction', 'community_restrictions', p_restriction, null, '{}'::jsonb);
end;
$$;

create function public.moderation_restrictions()
returns table (id uuid, user_id uuid, display_name text, until timestamptz, reason text, created_at timestamptz, can_lift boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.user_id, p.display_name, r.until, r.reason, r.created_at,
         r.created_by = auth.uid() or private.is_global_moderator()
  from public.community_restrictions r join public.profiles p on p.id = r.user_id
  where r.lifted_at is null and r.until > now()
    and (private.is_global_moderator() or r.created_by = auth.uid()
         or exists (select 1 from public.class_memberships cm
                     where cm.student_id = r.user_id and cm.status = 'active' and private.is_class_teacher(cm.class_id)))
  order by r.until
$$;

-- Schüler:innen, die die Lehrkraft aktiv unterrichtet (für Einschränkungen und eigene Gruppen)
create function public.community_member_candidates(p_school uuid)
returns table (user_id uuid, display_name text, account_kind text, context text)
language sql stable security definer set search_path = '' as $$
  select distinct on (x.user_id) x.user_id, x.display_name, x.account_kind, x.context
  from (
    select p.id as user_id, p.display_name, p.account_kind, c.name as context
    from public.class_teachers ct
    join public.classes c on c.id = ct.class_id and c.archived_at is null and c.school_id = p_school
    join public.class_memberships cm on cm.class_id = c.id and cm.status = 'active'
    join public.profiles p on p.id = cm.student_id and p.access_disabled_at is null
    where ct.teacher_id = auth.uid()
    union all
    select p.id, p.display_name, p.account_kind, null
    from public.school_memberships m
    join public.profiles p on p.id = m.user_id and p.access_disabled_at is null
    where m.school_id = p_school and m.member_role = 'teacher' and m.status = 'active' and m.user_id <> auth.uid()
  ) x
  where private.is_school_teacher(p_school)
  order by x.user_id, x.context nulls last
$$;

-- -----------------------------------------------------------------------------
-- RPCs: Gruppenverwaltung
-- -----------------------------------------------------------------------------
create function private.assert_group_members(p_school uuid, p_members uuid[])
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(array_length(p_members, 1), 0) > 200 then
    raise exception 'too many members' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_members, '{}')) u
    where u not in (select c.user_id from public.community_member_candidates(p_school) c)) then
    raise exception 'member not allowed' using errcode = '42501';
  end if;
end;
$$;

create function public.create_group(
  p_school uuid, p_kind text, p_title text, p_description text default null,
  p_program uuid default null, p_allow_anonymous boolean default true, p_members uuid[] default '{}'
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.is_school_teacher(p_school) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_kind not in ('custom', 'program') or (p_kind = 'program') <> (p_program is not null) then
    raise exception 'invalid kind' using errcode = '22023';
  end if;
  if p_kind = 'program' and not exists (select 1 from public.programs pr where pr.id = p_program and pr.status = 'published') then
    raise exception 'unknown program' using errcode = '22023';
  end if;
  if p_kind = 'custom' then
    perform private.assert_group_members(p_school, p_members);
  end if;
  if not private.hit_rate_limit('community_group', auth.uid()::text, 20, 86400) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.community_groups (kind, school_id, program_id, title, description, allow_anonymous, created_by)
  values (p_kind, p_school, p_program, btrim(p_title), nullif(btrim(coalesce(p_description, '')), ''),
          coalesce(p_allow_anonymous, true), auth.uid())
  returning id into v_id;
  if p_kind = 'custom' then
    insert into public.community_group_members (group_id, user_id, added_by)
    select v_id, u, auth.uid() from unnest(coalesce(p_members, '{}')) u
    union select v_id, auth.uid(), auth.uid();
  end if;
  perform private.audit('community.group_create', 'community_groups', v_id, p_school, jsonb_build_object('kind', p_kind));
  return v_id;
end;
$$;

create function public.update_group(
  p_group uuid, p_title text, p_description text, p_allow_anonymous boolean,
  p_posting_enabled boolean, p_moderation_mode text, p_archived boolean default false
) returns void language plpgsql volatile security definer set search_path = '' as $$
declare g public.community_groups;
begin
  select * into g from public.community_groups where id = p_group;
  if g.id is null or not private.can_moderate_group(p_group) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_moderation_mode not in ('post', 'pre') or (g.kind = 'students_global' and p_moderation_mode <> 'pre') then
    raise exception 'invalid moderation mode' using errcode = '22023';
  end if;
  if coalesce(p_archived, false) and g.kind not in ('custom', 'program') then
    raise exception 'cannot archive' using errcode = '22023';
  end if;
  update public.community_groups
     set title = case when kind in ('custom', 'program') then btrim(p_title) else title end,
         description = nullif(btrim(coalesce(p_description, '')), ''),
         allow_anonymous = coalesce(p_allow_anonymous, allow_anonymous),
         posting_enabled = coalesce(p_posting_enabled, posting_enabled),
         moderation_mode = p_moderation_mode,
         archived_at = case when coalesce(p_archived, false) then coalesce(archived_at, now()) else null end
   where id = p_group;
  perform private.audit('community.group_update', 'community_groups', p_group, g.school_id, '{}'::jsonb);
end;
$$;

create function public.set_group_members(p_group uuid, p_members uuid[])
returns void language plpgsql volatile security definer set search_path = '' as $$
declare g public.community_groups;
begin
  select * into g from public.community_groups where id = p_group;
  if g.id is null or g.kind <> 'custom' or not private.can_moderate_group(p_group) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform private.assert_group_members(g.school_id, p_members);
  delete from public.community_group_members m
   where m.group_id = p_group and m.user_id <> g.created_by and not (m.user_id = any (coalesce(p_members, '{}')));
  insert into public.community_group_members (group_id, user_id, added_by)
  select p_group, u, auth.uid() from unnest(coalesce(p_members, '{}')) u
  on conflict do nothing;
  perform private.audit('community.group_members', 'community_groups', p_group, g.school_id,
                        jsonb_build_object('count', coalesce(array_length(p_members, 1), 0)));
end;
$$;

create function public.group_members(p_group uuid)
returns table (user_id uuid, display_name text, account_kind text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.account_kind
  from public.community_group_members m
  join public.community_groups g on g.id = m.group_id
  join public.profiles p on p.id = m.user_id
  where m.group_id = p_group and g.kind = 'custom' and private.can_moderate_group(p_group)
  order by p.display_name
$$;

-- -----------------------------------------------------------------------------
-- RPCs: Nachrichten
-- -----------------------------------------------------------------------------
create function public.my_conversations(p_conversation uuid default null)
returns table (
  id uuid, kind text, title text, other_user_id uuid, school_name text, last_message_at timestamptz,
  last_message_preview text, unread bigint, can_send boolean
) language sql stable security definer set search_path = '' as $$
  select c.id, c.kind,
    case c.kind
      when 'class' then (select cl.name from public.classes cl where cl.id = c.class_id)
      when 'group' then c.title
      else (select p.display_name from public.conversation_members m join public.profiles p on p.id = m.user_id
             where m.conversation_id = c.id and m.user_id <> auth.uid() limit 1)
    end,
    case when c.kind = 'direct' then
      (select m.user_id from public.conversation_members m where m.conversation_id = c.id and m.user_id <> auth.uid() limit 1)
    end,
    (select s.name from public.schools s where s.id = c.school_id),
    c.last_message_at,
    (select left(m.body, 120) from public.messages m
      where m.conversation_id = c.id and m.status = 'visible' and not private.is_blocked_by(m.sender_id)
      order by m.created_at desc limit 1),
    (select count(*) from public.messages m
      where m.conversation_id = c.id and m.sender_id <> auth.uid() and m.status = 'visible'
        and not private.is_blocked_by(m.sender_id)
        and m.created_at > coalesce((select r.last_read_at from public.conversation_reads r
                                      where r.conversation_id = c.id and r.user_id = auth.uid()), '-infinity')),
    private.can_send_message(c.id)
  from public.conversations c
  where (p_conversation is null or c.id = p_conversation)
    and (c.class_id in (
           select cm.class_id from public.class_memberships cm where cm.student_id = auth.uid() and cm.status = 'active'
           union select ct.class_id from public.class_teachers ct where ct.teacher_id = auth.uid())
         or c.id in (select m.conversation_id from public.conversation_members m
                      where m.user_id = auth.uid() and m.left_at is null))
    and private.can_read_conversation(c.id)
  order by c.last_message_at desc nulls last, c.created_at desc
$$;

create function public.conversation_messages(p_conversation uuid, p_before timestamptz default null, p_limit integer default 50)
returns table (
  id uuid, sender_id uuid, sender_name text, sender_kind text, body text, hidden boolean,
  is_mine boolean, created_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select x.* from (
    select m.id, m.sender_id, p.display_name, p.account_kind,
      case when m.status = 'visible' then m.body end,
      m.status = 'hidden', m.sender_id = auth.uid(), m.created_at
    from public.messages m join public.profiles p on p.id = m.sender_id
    where m.conversation_id = p_conversation
      and private.can_read_conversation(p_conversation)
      and not private.is_blocked_by(m.sender_id)
      and (p_before is null or m.created_at < p_before)
    order by m.created_at desc
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
  ) x
  order by x.created_at
$$;

create function public.send_message(p_conversation uuid, p_body text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_can_write();
  if not private.can_send_message(p_conversation) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.hit_rate_limit('message_minute', auth.uid()::text, 20, 60)
     or not private.hit_rate_limit('message_hour', auth.uid()::text, 300, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.messages (conversation_id, sender_id, body)
  values (p_conversation, auth.uid(), btrim(p_body))
  returning id into v_id;
  update public.conversations set last_message_at = now() where id = p_conversation;
  insert into public.conversation_reads (conversation_id, user_id, last_read_at)
  values (p_conversation, auth.uid(), now())
  on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;
  return v_id;
end;
$$;

create function public.mark_conversation_read(p_conversation uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.can_read_conversation(p_conversation) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.conversation_reads (conversation_id, user_id, last_read_at)
  values (p_conversation, auth.uid(), now())
  on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;
end;
$$;

-- Erlaubte 1:1-Kontakte (keine offene Personensuche)
create function public.message_contacts()
returns table (user_id uuid, display_name text, relation text, context text)
language sql stable security definer set search_path = '' as $$
  select distinct on (x.user_id) x.user_id, x.display_name, x.relation, x.context
  from (
    -- Mitschüler:innen
    select p.id as user_id, p.display_name, 'classmate'::text as relation, c.name as context
    from public.class_memberships ma
    join public.class_memberships mb on mb.class_id = ma.class_id and mb.status = 'active' and mb.student_id <> ma.student_id
    join public.classes c on c.id = ma.class_id
    join public.profiles p on p.id = mb.student_id
    where ma.student_id = auth.uid() and ma.status = 'active'
    union all
    -- Kolleg:innen
    select p.id, p.display_name, 'colleague', s.name
    from public.school_memberships a
    join public.school_memberships b on b.school_id = a.school_id and b.member_role = 'teacher'
      and b.status = 'active' and b.user_id <> a.user_id
    join public.schools s on s.id = a.school_id
    join public.profiles p on p.id = b.user_id
    where a.user_id = auth.uid() and a.member_role = 'teacher' and a.status = 'active'
    union all
    -- Eltern meiner Schüler:innen
    select p.id, p.display_name, 'parent', ch.display_name || ' · ' || c.name
    from public.class_teachers ct
    join public.classes c on c.id = ct.class_id
    join public.class_memberships cm on cm.class_id = c.id and cm.status = 'active'
    join public.parent_student_links l on l.student_id = cm.student_id and l.status = 'active'
    join public.profiles p on p.id = l.parent_id
    join public.profiles ch on ch.id = cm.student_id
    where ct.teacher_id = auth.uid()
    union all
    -- Lehrkräfte meiner Kinder
    select p.id, p.display_name, 'teacher', ch.display_name || ' · ' || c.name
    from public.parent_student_links l
    join public.class_memberships cm on cm.student_id = l.student_id and cm.status = 'active'
    join public.classes c on c.id = cm.class_id
    join public.class_teachers ct on ct.class_id = c.id
    join public.profiles p on p.id = ct.teacher_id
    join public.profiles ch on ch.id = l.student_id
    where l.parent_id = auth.uid() and l.status = 'active'
  ) x
  where private.can_direct_message(auth.uid(), x.user_id)
  order by x.user_id, x.context
$$;

create function public.start_direct_conversation(p_user uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_key text;
  v_id uuid;
begin
  perform private.assert_can_write();
  if not private.can_direct_message(auth.uid(), p_user) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_key := least(auth.uid(), p_user)::text || ':' || greatest(auth.uid(), p_user)::text;
  select id into v_id from public.conversations where direct_key = v_key;
  if v_id is null then
    if not private.hit_rate_limit('direct_conversation', auth.uid()::text, 20, 3600) then
      raise exception 'rate limited' using errcode = 'RS429';
    end if;
    insert into public.conversations (kind, direct_key, is_demo, created_by)
    values ('direct', v_key, private.is_demo_user(), auth.uid())
    returning id into v_id;
  end if;
  insert into public.conversation_members (conversation_id, user_id)
  values (v_id, auth.uid()), (v_id, p_user)
  on conflict (conversation_id, user_id) do update set left_at = null;
  return v_id;
end;
$$;

-- Gruppenchat für Lehrkräfte derselben Schule
create function public.create_group_conversation(p_school uuid, p_title text, p_members uuid[])
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_can_write();
  if not private.is_school_teacher(p_school)
     or not exists (select 1 from public.schools s where s.id = p_school and s.messaging_enabled and s.archived_at is null) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(array_length(p_members, 1), 0) not between 1 and 50 then
    raise exception 'invalid members' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_members) u where u = auth.uid() or not private.is_school_teacher(p_school, u)) then
    raise exception 'member not allowed' using errcode = '42501';
  end if;
  if not private.hit_rate_limit('group_conversation', auth.uid()::text, 10, 86400) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  insert into public.conversations (kind, school_id, title, is_demo, created_by)
  values ('group', p_school, btrim(p_title), private.school_is_demo(p_school), auth.uid())
  returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id)
  select v_id, u from unnest(p_members) u union select v_id, auth.uid();
  return v_id;
end;
$$;

create function public.leave_conversation(p_conversation uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.conversation_members set left_at = now()
   where conversation_id = p_conversation and user_id = auth.uid() and left_at is null
     and exists (select 1 from public.conversations c where c.id = p_conversation and c.kind = 'group');
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPCs: Übersicht und Schulschalter
-- -----------------------------------------------------------------------------
create function public.my_community_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'rulesVersion', private.community_rules_version(),
    'accepted', private.has_community_consent(),
    'restrictedUntil', private.restricted_until(),
    'unreadNotices', (select count(*) from public.community_notices n where n.user_id = auth.uid() and n.read_at is null),
    'unreadMessages', (select coalesce(sum(c.unread), 0) from public.my_conversations() c),
    'isModerator', private.is_global_moderator(),
    'moderationOpen', (select count(*) from public.moderation_reports()) + (select count(*) from public.moderation_queue())
  )
$$;

create function public.set_school_communication(
  p_school uuid, p_community boolean, p_messaging boolean, p_student_direct boolean
) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('schools.manage', p_school) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.schools
     set community_enabled = p_community, messaging_enabled = p_messaging,
         student_direct_messages_enabled = p_student_direct
   where id = p_school;
  if not found then
    raise exception 'not found' using errcode = '42501';
  end if;
  perform private.audit('school.communication', 'schools', p_school, p_school,
    jsonb_build_object('community', p_community, 'messaging', p_messaging, 'student_direct', p_student_direct));
end;
$$;

-- -----------------------------------------------------------------------------
-- Rechte und Policies
-- -----------------------------------------------------------------------------
alter table public.community_categories enable row level security;
alter table public.community_groups enable row level security;
alter table public.community_group_members enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_reactions enable row level security;
alter table public.community_saves enable row level security;
alter table public.community_post_hides enable row level security;
alter table public.community_polls enable row level security;
alter table public.community_poll_votes enable row level security;
alter table public.community_consents enable row level security;
alter table public.community_restrictions enable row level security;
alter table public.user_blocks enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.conversation_reads enable row level security;
alter table public.messages enable row level security;
alter table public.content_reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.community_notices enable row level security;

revoke all on public.community_categories, public.community_groups, public.community_group_members,
  public.community_posts, public.community_comments, public.community_reactions, public.community_saves,
  public.community_post_hides, public.community_polls, public.community_poll_votes, public.community_consents,
  public.community_restrictions, public.user_blocks, public.conversations, public.conversation_members,
  public.conversation_reads, public.messages, public.content_reports, public.moderation_actions,
  public.community_notices
  from anon, authenticated;

-- Lesbar (Schreiben nur über RPCs). Beiträge, Kommentare, Reaktionen, Stimmen,
-- Moderationsprotokoll und Gruppenmitglieder sind nicht direkt lesbar.
grant select on public.community_categories, public.community_groups, public.community_consents,
  public.community_restrictions, public.user_blocks, public.community_notices, public.content_reports,
  public.conversations, public.messages, public.community_saves
  to authenticated;

create policy "categories readable" on public.community_categories for select to authenticated using (true);
create policy "groups accessible" on public.community_groups for select to authenticated
  using (private.can_access_group(id));
create policy "own consent" on public.community_consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own restrictions" on public.community_restrictions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own blocks" on public.user_blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "own notices" on public.community_notices for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own reports" on public.content_reports for select to authenticated
  using (reporter_id = (select auth.uid()));
create policy "own saves" on public.community_saves for select to authenticated
  using (user_id = (select auth.uid()));
create policy "conversations readable" on public.conversations for select to authenticated
  using (private.can_read_conversation(id));
-- Für Supabase Realtime: sichtbare Nachrichten lesbarer Unterhaltungen
create policy "messages readable" on public.messages for select to authenticated
  using (status = 'visible' and private.can_read_conversation(conversation_id));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;

-- Interne Hilfsfunktionen: für Policies benötigte bleiben ausführbar.
revoke all on function
  private.prepare_group(), private.create_school_spaces(), private.create_class_spaces(),
  private.visible_posts(uuid), private.can_direct_message(uuid, uuid), private.shares_space(uuid, uuid),
  private.can_handle_report(uuid, uuid), private.notify(uuid, text, text, uuid, uuid, timestamptz),
  private.assert_can_write(), private.assert_post_readable(uuid), private.assert_group_members(uuid, uuid[]),
  private.target_has_open_report(text, uuid), private.can_send_message(uuid, uuid),
  private.is_blocked_by(uuid, uuid), private.restricted_until(uuid), private.has_community_consent(uuid),
  private.group_title(uuid), private.is_active_student_of_school(uuid, uuid), private.account_active(uuid),
  private.is_global_moderator(uuid), private.can_moderate_group(uuid, uuid), private.community_rules_version()
  from public, anon, authenticated;
revoke all on function private.can_access_group(uuid, uuid), private.can_read_conversation(uuid, uuid)
  from public, anon;
grant execute on function private.can_access_group(uuid, uuid), private.can_read_conversation(uuid, uuid)
  to authenticated, service_role;

revoke all on function
  public.accept_community_rules(), public.my_groups(uuid), public.group_feed(uuid, text, timestamptz, integer),
  public.post_detail(uuid), public.saved_posts(), public.post_comments(uuid),
  public.create_post(uuid, text, text, boolean, text, text[], integer), public.update_post(uuid, text, text),
  public.delete_post(uuid), public.create_comment(uuid, text, boolean), public.delete_comment(uuid),
  public.set_reaction(uuid, text), public.toggle_save(uuid), public.hide_post(uuid), public.vote_poll(uuid, integer),
  public.report_content(text, uuid, text, text), public.block_user(uuid), public.unblock_user(uuid),
  public.my_blocks(), public.my_notices(), public.mark_notices_read(),
  public.moderate_content(text, uuid, text, text), public.moderate_message(uuid, text, text),
  public.moderation_queue(), public.moderation_reports(), public.resolve_report(uuid, text, text, text),
  public.reveal_author(uuid, text), public.restrict_user(uuid, integer, text), public.lift_restriction(uuid),
  public.moderation_restrictions(), public.community_member_candidates(uuid),
  public.create_group(uuid, text, text, text, uuid, boolean, uuid[]),
  public.update_group(uuid, text, text, boolean, boolean, text, boolean), public.set_group_members(uuid, uuid[]),
  public.group_members(uuid), public.my_conversations(uuid), public.conversation_messages(uuid, timestamptz, integer),
  public.send_message(uuid, text), public.mark_conversation_read(uuid), public.message_contacts(),
  public.start_direct_conversation(uuid), public.create_group_conversation(uuid, text, uuid[]),
  public.leave_conversation(uuid), public.my_community_status(),
  public.set_school_communication(uuid, boolean, boolean, boolean)
  from public, anon;
grant execute on function
  public.accept_community_rules(), public.my_groups(uuid), public.group_feed(uuid, text, timestamptz, integer),
  public.post_detail(uuid), public.saved_posts(), public.post_comments(uuid),
  public.create_post(uuid, text, text, boolean, text, text[], integer), public.update_post(uuid, text, text),
  public.delete_post(uuid), public.create_comment(uuid, text, boolean), public.delete_comment(uuid),
  public.set_reaction(uuid, text), public.toggle_save(uuid), public.hide_post(uuid), public.vote_poll(uuid, integer),
  public.report_content(text, uuid, text, text), public.block_user(uuid), public.unblock_user(uuid),
  public.my_blocks(), public.my_notices(), public.mark_notices_read(),
  public.moderate_content(text, uuid, text, text), public.moderate_message(uuid, text, text),
  public.moderation_queue(), public.moderation_reports(), public.resolve_report(uuid, text, text, text),
  public.reveal_author(uuid, text), public.restrict_user(uuid, integer, text), public.lift_restriction(uuid),
  public.moderation_restrictions(), public.community_member_candidates(uuid),
  public.create_group(uuid, text, text, text, uuid, boolean, uuid[]),
  public.update_group(uuid, text, text, boolean, boolean, text, boolean), public.set_group_members(uuid, uuid[]),
  public.group_members(uuid), public.my_conversations(uuid), public.conversation_messages(uuid, timestamptz, integer),
  public.send_message(uuid, text), public.mark_conversation_read(uuid), public.message_contacts(),
  public.start_direct_conversation(uuid), public.create_group_conversation(uuid, text, uuid[]),
  public.leave_conversation(uuid), public.my_community_status(),
  public.set_school_communication(uuid, boolean, boolean, boolean)
  to authenticated;
