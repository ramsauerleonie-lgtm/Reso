-- Phase 10: Benachrichtigungen (In-App, E-Mail, Web-Push), Zeitpläne, neutrale Kauf-Schnittstelle (Ablefy
-- vorbereitet, Empfang gesperrt bis zur geprüften Dokumentation), KI-Einstellungen (standardmäßig aus).
-- Freigegeben (2026-12-14): neutrale Kauf-Schnittstelle + manuelle Codes · SMTP neutral, nur Erwachsene,
-- Opt-in · Web-Push optional, nur Erwachsene, ohne Inhalt · KI vorbereitet und aus, Schüler:innen erst
-- nach erneuter Freigabe.

-- -----------------------------------------------------------------------------
-- Berechtigungen
-- -----------------------------------------------------------------------------
insert into public.permissions (key, description) values
  ('notices.send', 'Mitteilungen der Verwaltung an Rollen bzw. eine Schule senden')
on conflict (key) do nothing;
insert into public.role_permissions (role_key, permission_key) values
  ('super_admin', 'notices.send'), ('school_admin', 'notices.send')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Benachrichtigungen
-- -----------------------------------------------------------------------------
-- Gespeichert werden nur Art, unkritische Parameter (z. B. Titel eines Termins) und ein App-Link –
-- nie Nachrichteninhalte, Check-ins, Reflexionen oder Antworten.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in (
    'module_available', 'program_unlocked', 'project_task', 'message', 'event_published', 'event_reminder',
    'event_cancelled', 'survey_open', 'license_activated', 'license_expiring', 'admin_notice')),
  params jsonb not null default '{}'::jsonb check (jsonb_typeof(params) = 'object' and octet_length(params::text) <= 4000),
  link text check (link ~ '^/[A-Za-z0-9/_?=&.-]*$' and char_length(link) <= 300),
  dedupe_key text check (char_length(dedupe_key) <= 200),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create unique index notifications_dedupe_uidx on public.notifications (user_id, dedupe_key);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.notification_preferences (
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('learning', 'messages', 'events', 'licenses', 'projects', 'admin')),
  in_app boolean not null default true,
  email boolean not null default false,
  push boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Versand-Warteschlange für E-Mail/Push (nur der Server mit Service-Rolle liest sie).
create table private.delivery_queue (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel text not null check (channel in ('email', 'push')),
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  attempts integer not null default 0,
  last_error text check (char_length(last_error) <= 300),
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (notification_id, channel)
);
create index delivery_queue_pending_idx on private.delivery_queue (channel, created_at) where status in ('pending', 'sending');

create function private.notification_category(p_kind text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_kind in ('module_available', 'program_unlocked') then 'learning'
    when p_kind = 'message' then 'messages'
    when p_kind in ('event_published', 'event_reminder', 'event_cancelled', 'survey_open') then 'events'
    when p_kind in ('license_activated', 'license_expiring') then 'licenses'
    when p_kind = 'project_task' then 'projects'
    else 'admin' end
$$;

-- E-Mail/Push nur für aktive, bestätigte Erwachsenenkonten außerhalb der Demo.
create function private.can_receive_external(p_user uuid, p_channel text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p join auth.users u on u.id = p.id
     where p.id = p_user and p.account_kind = 'adult' and not p.is_demo and p.access_disabled_at is null
       and (p_channel <> 'email' or (u.email is not null and u.email_confirmed_at is not null)))
$$;

-- Zentrale Erzeugung. Doppelte Hinweise (gleicher dedupe_key) werden ignoriert.
create function private.notify_user(p_user uuid, p_kind text, p_params jsonb, p_link text, p_dedupe text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid; v_cat text := private.notification_category(p_kind); v_pref public.notification_preferences;
begin
  if p_user is null or not private.account_active(p_user) then return null; end if;
  select * into v_pref from public.notification_preferences where user_id = p_user and category = v_cat;
  if found and not v_pref.in_app and v_cat <> 'admin' then return null; end if;
  insert into public.notifications (user_id, kind, params, link, dedupe_key)
  values (p_user, p_kind, coalesce(p_params, '{}'::jsonb), p_link, p_dedupe)
  on conflict (user_id, dedupe_key) do nothing
  returning id into v_id;
  if v_id is null then return null; end if;
  if coalesce(v_pref.email, false) and private.can_receive_external(p_user, 'email') then
    insert into private.delivery_queue (notification_id, user_id, channel) values (v_id, p_user, 'email');
  end if;
  if coalesce(v_pref.push, false) and private.can_receive_external(p_user, 'push')
     and exists (select 1 from public.push_subscriptions s where s.user_id = p_user) then
    insert into private.delivery_queue (notification_id, user_id, channel) values (v_id, p_user, 'push');
  end if;
  return v_id;
end;
$$;

create function public.my_notifications(p_limit integer default 50, p_before timestamptz default null)
returns table (id uuid, kind text, params jsonb, link text, created_at timestamptz, read_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.id, n.kind, n.params, n.link, n.created_at, n.read_at
    from public.notifications n
   where n.user_id = auth.uid() and (p_before is null or n.created_at < p_before)
   order by n.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

create function public.notification_unread_count()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.notifications where user_id = auth.uid() and read_at is null
$$;

-- p_ids null = alle als gelesen markieren.
create function public.mark_notifications_read(p_ids uuid[] default null)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare v_count integer;
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create function public.my_notification_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'email_allowed', private.can_receive_external(auth.uid(), 'email'),
    'push_allowed', private.can_receive_external(auth.uid(), 'push'),
    'push_devices', (select count(*) from public.push_subscriptions s where s.user_id = auth.uid()),
    'categories', (select jsonb_agg(jsonb_build_object(
        'category', c, 'in_app', coalesce(p.in_app, true), 'email', coalesce(p.email, false),
        'push', coalesce(p.push, false)) order by o)
      from unnest(array['learning', 'messages', 'events', 'licenses', 'projects', 'admin']) with ordinality as x(c, o)
      left join public.notification_preferences p on p.user_id = auth.uid() and p.category = x.c))
$$;

create function public.set_notification_setting(p_category text, p_in_app boolean, p_email boolean, p_push boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.account_active() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_category not in ('learning', 'messages', 'events', 'licenses', 'projects', 'admin')
     or p_in_app is null or p_email is null or p_push is null then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  -- E-Mail/Push nur für Erwachsene (freigegeben); Mitteilungen der Verwaltung bleiben in der App sichtbar.
  if (p_email and not private.can_receive_external(auth.uid(), 'email'))
     or (p_push and not private.can_receive_external(auth.uid(), 'push')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.notification_preferences (user_id, category, in_app, email, push, updated_at)
  values (auth.uid(), p_category, p_in_app or p_category = 'admin', p_email, p_push, now())
  on conflict (user_id, category) do update
    set in_app = excluded.in_app, email = excluded.email, push = excluded.push, updated_at = now();
end;
$$;

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_receive_external(auth.uid(), 'push') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000
     or char_length(coalesce(p_p256dh, '')) not between 20 and 200
     or char_length(coalesce(p_auth, '')) not between 8 and 100 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if (select count(*) from public.push_subscriptions s where s.user_id = auth.uid()) >= 10
     and not exists (select 1 from public.push_subscriptions s where s.endpoint = p_endpoint) then
    raise exception 'too many devices' using errcode = 'RS429';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

create function public.delete_push_subscription(p_endpoint text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.push_subscriptions where user_id = auth.uid() and (p_endpoint is null or endpoint = p_endpoint);
end;
$$;

-- Versand (nur Service-Rolle): Einträge reservieren, Einstellungen erneut prüfen, Ergebnis melden.
create function public.claim_deliveries(p_channel text, p_limit integer default 50)
returns table (id uuid, user_id uuid, email text, locale text, kind text, params jsonb, link text)
language plpgsql volatile security definer set search_path = '' as $$
begin
  -- Abgemeldete Kanäle überspringen.
  update private.delivery_queue q set status = 'skipped'
   where q.channel = p_channel and q.status = 'pending'
     and (not private.can_receive_external(q.user_id, p_channel)
          or not exists (select 1 from public.notifications n
                           join public.notification_preferences pr
                             on pr.user_id = n.user_id and pr.category = private.notification_category(n.kind)
                          where n.id = q.notification_id
                            and ((p_channel = 'email' and pr.email) or (p_channel = 'push' and pr.push))));
  return query
    with picked as (
      select q.id from private.delivery_queue q
       where q.channel = p_channel
         and (q.status = 'pending' or (q.status = 'sending' and q.locked_until < now()))
       order by q.created_at
       limit least(greatest(coalesce(p_limit, 50), 1), 200)
       for update skip locked
    ), upd as (
      update private.delivery_queue q
         set status = 'sending', attempts = q.attempts + 1, locked_until = now() + interval '10 minutes'
        from picked where q.id = picked.id
      returning q.id, q.user_id, q.notification_id
    )
    select upd.id, upd.user_id,
           case when p_channel = 'email' then u.email::text end,
           p.locale, n.kind, n.params, n.link
      from upd
      join public.notifications n on n.id = upd.notification_id
      join public.profiles p on p.id = upd.user_id
      join auth.users u on u.id = upd.user_id;
end;
$$;

create function public.finish_delivery(p_id uuid, p_ok boolean, p_error text default null)
returns void language sql volatile security definer set search_path = '' as $$
  update private.delivery_queue
     set status = case when p_ok then 'sent' when attempts >= 5 then 'failed' else 'pending' end,
         sent_at = case when p_ok then now() end,
         last_error = case when p_ok then null else left(p_error, 300) end,
         locked_until = null
   where id = p_id
$$;

create function public.push_targets(p_user uuid)
returns table (endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = '' as $$
  select s.endpoint, s.p256dh, s.auth from public.push_subscriptions s where s.user_id = p_user
$$;

-- Abgelaufene Abos (HTTP 404/410 vom Push-Dienst) entfernen.
create function public.remove_push_endpoint(p_endpoint text)
returns void language sql volatile security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint
$$;

-- -----------------------------------------------------------------------------
-- Auslöser für Benachrichtigungen
-- -----------------------------------------------------------------------------
-- Nachrichten: höchstens ein Hinweis je Unterhaltung und Tag, ohne Inhalt.
create function private.on_message_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select m.user_id from public.conversation_members m
            where m.conversation_id = new.conversation_id and m.left_at is null and m.user_id <> new.sender_id
  loop
    perform private.notify_user(r.user_id, 'message', '{}'::jsonb, '/messages/' || new.conversation_id,
      'msg:' || new.conversation_id || ':' || to_char(now() at time zone 'Europe/Vienna', 'YYYY-MM-DD'));
  end loop;
  return null;
end;
$$;
create trigger messages_notify after insert on public.messages
  for each row execute function private.on_message_insert();

-- Projektaufgaben: Hinweis an die neu zuständige Person.
create function private.on_project_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and new.assignee_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) then
    perform private.notify_user(new.assignee_id, 'project_task',
      jsonb_build_object('task', new.title, 'project', (select p.title from public.projects p where p.id = new.project_id)),
      '/projects/' || new.project_id, 'task:' || new.id || ':' || new.assignee_id);
  end if;
  return null;
end;
$$;
create trigger project_tasks_notify after insert or update of assignee_id on public.project_tasks
  for each row execute function private.on_project_task();

-- Lizenzen: Aktivierung für eine Person; Freischaltung für eine Klasse an deren Schüler:innen.
create function private.on_license_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and new.status = 'active'
     and (tg_op = 'INSERT' or old.status is distinct from 'active' or old.user_id is distinct from new.user_id) then
    perform private.notify_user(new.user_id, 'license_activated',
      jsonb_build_object('product', (select p.title from public.products p where p.id = new.product_id)),
      '/licenses', 'license:' || new.id || ':' || coalesce(new.renewal_count, 0));
  end if;
  return null;
end;
$$;
create trigger licenses_notify after insert or update of status, user_id on public.licenses
  for each row execute function private.on_license_change();

create function private.on_class_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; v_title jsonb;
begin
  if new.disabled_at is null and (tg_op = 'INSERT' or old.disabled_at is not null) then
    select p.title into v_title from public.licenses l join public.products p on p.id = l.product_id
     where l.id = new.license_id;
    for r in select cm.student_id from public.class_memberships cm
              where cm.class_id = new.class_id and cm.status = 'active'
    loop
      perform private.notify_user(r.student_id, 'program_unlocked', jsonb_build_object('product', v_title),
        '/programs', 'class-license:' || new.id || ':' || r.student_id);
    end loop;
  end if;
  return null;
end;
$$;
create trigger license_class_assignments_notify after insert or update of disabled_at
  on public.license_class_assignments for each row execute function private.on_class_assignment();

-- Kandidat:innen für Klassen-/Schulbereiche (Zielgruppe wird danach mit in_audience geprüft).
-- Globale Termine/Umfragen erzeugen keine Massenhinweise; sie erscheinen im Kalender bzw. unter „Umfragen“.
create function private.scope_candidates(p_scope text, p_school uuid, p_class uuid)
returns table (user_id uuid) language sql stable security definer set search_path = '' as $$
  select cm.student_id from public.class_memberships cm join public.classes c on c.id = cm.class_id
   where cm.status = 'active' and ((p_scope = 'class' and c.id = p_class) or (p_scope = 'school' and c.school_id = p_school))
  union
  select ct.teacher_id from public.class_teachers ct where p_scope = 'class' and ct.class_id = p_class
  union
  select sm.user_id from public.school_memberships sm
   where p_scope = 'school' and sm.school_id = p_school and sm.status = 'active'
  union
  select l.parent_id from public.parent_student_links l
    join public.class_memberships cm on cm.student_id = l.student_id and cm.status = 'active'
    join public.classes c on c.id = cm.class_id
   where l.status = 'active'
     and ((p_scope = 'class' and c.id = p_class) or (p_scope = 'school' and c.school_id = p_school))
$$;

create function private.on_event_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.status = 'published' and old.status = 'draft' and new.scope <> 'global' then
    for r in select c.user_id from private.scope_candidates(new.scope, new.school_id, new.class_id) c
              where private.in_audience(new.scope, new.school_id, new.class_id, new.audience, new.is_demo, c.user_id)
                and c.user_id is distinct from new.created_by
    loop
      perform private.notify_user(r.user_id, 'event_published',
        jsonb_build_object('title', new.title, 'starts_at', new.starts_at), '/events/' || new.id, 'event:' || new.id);
    end loop;
  elsif new.status = 'cancelled' and old.status = 'published' then
    for r in select er.user_id from public.event_registrations er where er.event_id = new.id and er.status = 'registered'
    loop
      perform private.notify_user(r.user_id, 'event_cancelled', jsonb_build_object('title', new.title),
        '/events/' || new.id, 'event-cancelled:' || new.id);
    end loop;
  end if;
  return null;
end;
$$;
create trigger events_notify after update of status on public.events
  for each row execute function private.on_event_status();

create function private.on_survey_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.status = 'published' and old.status = 'draft' and new.scope <> 'global'
     and (new.opens_at is null or new.opens_at <= now()) then
    for r in select c.user_id from private.scope_candidates(new.scope, new.school_id, new.class_id) c
              where private.in_audience(new.scope, new.school_id, new.class_id, new.audience, new.is_demo, c.user_id)
                and c.user_id is distinct from new.created_by
    loop
      perform private.notify_user(r.user_id, 'survey_open', jsonb_build_object('title', new.title),
        '/surveys/' || new.id, 'survey:' || new.id);
    end loop;
  end if;
  return null;
end;
$$;
create trigger surveys_notify after update of status on public.surveys
  for each row execute function private.on_survey_status();

-- -----------------------------------------------------------------------------
-- Mitteilungen der Verwaltung
-- -----------------------------------------------------------------------------
create function public.send_admin_notice(p_roles text[], p_school uuid, p_title text, p_body text)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare v_count integer := 0; r record; v_key text := 'notice:' || gen_random_uuid();
begin
  if auth.uid() is null or not private.has_permission('notices.send', p_school) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- Ohne Schule nur mit globalem Recht.
  if p_school is null and not exists (
       select 1 from private.active_roles(auth.uid()) gr join public.role_permissions rp on rp.role_key = gr.role_key
        where rp.permission_key = 'notices.send' and gr.school_id is null) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_roles is null or cardinality(p_roles) not between 1 and 4
     or not p_roles <@ array['student', 'teacher', 'parent', 'private_participant']
     or (p_school is not null and 'private_participant' = any(p_roles))
     or char_length(btrim(coalesce(p_title, ''))) not between 1 and 120
     or char_length(coalesce(p_body, '')) > 2000 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if not private.hit_rate_limit('admin_notice', auth.uid()::text, 10, 86400) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
  for r in
    select distinct p.id from public.profiles p
     where p.access_disabled_at is null and p.is_demo = private.is_demo_user()
       and exists (select 1 from private.active_roles(p.id) ar where ar.role_key = any(p_roles))
       and (p_school is null or p.id in (select c.user_id from private.scope_candidates('school', p_school, null) c))
  loop
    if private.notify_user(r.id, 'admin_notice', jsonb_build_object('title', btrim(p_title), 'body', btrim(coalesce(p_body, ''))),
                      '/notifications', v_key) is not null then
      v_count := v_count + 1;
    end if;
  end loop;
  perform private.audit('notices.sent', 'notifications', null, p_school,
                        jsonb_build_object('roles', p_roles, 'recipients', v_count));
  return v_count;
end;
$$;

-- -----------------------------------------------------------------------------
-- Zeitpläne (Aufruf durch den Server mit Service-Rolle, z. B. stündlich)
-- -----------------------------------------------------------------------------
create function public.run_scheduled_jobs()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r record; v_lic integer := 0; v_events integer := 0; v_modules integer := 0;
begin
  -- Lizenzablauf (30 und 7 Tage vorher): Inhaber:in bzw. Schuladministration.
  for r in select * from public.collect_license_reminders() loop
    if r.user_id is not null then
      v_lic := v_lic + (private.notify_user(r.user_id, 'license_expiring',
        jsonb_build_object('product', (select p.title from public.products p where p.key = r.product_key),
                           'ends_at', r.ends_at, 'days', r.threshold_days),
        '/licenses', 'license-expiring:' || r.license_id || ':' || r.threshold_days) is not null)::integer;
    else
      v_lic := v_lic + (select count(private.notify_user(ur.user_id, 'license_expiring',
        jsonb_build_object('product', (select p.title from public.products p where p.key = r.product_key),
                           'ends_at', r.ends_at, 'days', r.threshold_days),
        '/teach/products', 'license-expiring:' || r.license_id || ':' || r.threshold_days))::integer
        from public.user_roles ur
       where ur.role_key = 'school_admin' and ur.school_id = r.school_id and ur.revoked_at is null
         and (ur.expires_at is null or ur.expires_at > now()));
    end if;
  end loop;

  -- Termin-Erinnerungen im gewählten Fenster.
  for r in select er.user_id, e.id, e.title, e.starts_at
             from public.event_registrations er join public.events e on e.id = er.event_id
            where er.status = 'registered' and er.remind_minutes is not null and e.status = 'published'
              and e.starts_at > now() and now() >= e.starts_at - make_interval(mins => er.remind_minutes)
  loop
    v_events := v_events + (private.notify_user(r.user_id, 'event_reminder',
      jsonb_build_object('title', r.title, 'starts_at', r.starts_at), '/events/' || r.id,
      'event-reminder:' || r.id) is not null)::integer;
  end loop;

  -- Neu verfügbare Module (monatliche Freischaltung oder individuelle Freischaltung der letzten 3 Tage).
  for r in
    with learners as (
      select pr.id as program_id, p.id as user_id, private.program_access_start(pr.id, p.id) as start
        from public.programs pr
       cross join public.profiles p
       where pr.status = 'published' and pr.unlock_mode = 'monthly' and p.access_disabled_at is null
         and exists (select 1 from private.active_roles(p.id) ar where ar.role_key in ('student', 'private_participant'))
    )
    select m.id as module_id, l.user_id, m.position, pr.slug,
           (select t.title from public.module_translations t where t.module_id = m.id order by (t.locale = 'de') desc limit 1) as title
      from learners l
      join public.modules m on m.program_id = l.program_id and m.status = 'published' and m.position > 1
      join public.programs pr on pr.id = l.program_id
     where l.start is not null
       and l.start + coalesce(make_interval(days => m.unlock_after_days), make_interval(months => m.position - 1))
           between now() - interval '3 days' and now()
       and private.module_is_available(m.id, l.user_id)
  loop
    v_modules := v_modules + (private.notify_user(r.user_id, 'module_available', jsonb_build_object('title', r.title),
      '/programs/' || r.slug || '/modules/' || r.position, 'module:' || r.module_id) is not null)::integer;
  end loop;

  return jsonb_build_object('license_reminders', v_lic, 'event_reminders', v_events, 'module_notices', v_modules);
end;
$$;

-- Support-Anhänge nach Ablauf (Pfade zum Löschen im Speicher zurückgeben).
create function public.collect_expired_support_files()
returns table (storage_path text) language sql volatile security definer set search_path = '' as $$
  select c.storage_path from private.collect_expired_support_attachments() c
$$;

-- Alte, gelesene Hinweise und erledigte Versandeinträge aufräumen (Datensparsamkeit).
create function public.cleanup_notifications()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_n integer; v_q integer;
begin
  delete from public.notifications where read_at is not null and read_at < now() - interval '90 days';
  get diagnostics v_n = row_count;
  delete from public.notifications where created_at < now() - interval '365 days';
  -- Nicht zustellbare Einträge (z. B. Kanal nie eingerichtet) verfallen nach 7 Tagen.
  update private.delivery_queue set status = 'skipped', last_error = 'expired'
   where status in ('pending', 'sending') and created_at < now() - interval '7 days';
  delete from private.delivery_queue where status in ('sent', 'failed', 'skipped') and created_at < now() - interval '30 days';
  get diagnostics v_q = row_count;
  return jsonb_build_object('notifications', v_n, 'deliveries', v_q);
end;
$$;

-- -----------------------------------------------------------------------------
-- Neutrale Kauf-Schnittstelle (Ablefy vorbereitet; Testmodus mit fiktiven Käufen)
-- -----------------------------------------------------------------------------
create table public.purchase_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('ablefy', 'test')),
  external_id text not null check (char_length(external_id) between 1 and 200),
  event_type text not null check (event_type in ('purchase', 'renewal', 'refund', 'cancellation', 'expiry')),
  product_ref text not null check (char_length(product_ref) between 1 and 120),
  purchase_ref text not null check (char_length(purchase_ref) between 1 and 120),
  -- Nur bis zur Zuordnung gespeichert (Datensparsamkeit), danach entfernt.
  buyer_email text check (char_length(buyer_email) <= 254),
  months integer check (months between 1 and 60),
  occurred_at timestamptz,
  status text not null default 'received'
    check (status in ('received', 'processed', 'awaiting_account', 'failed', 'ignored')),
  error text check (char_length(error) <= 200),
  user_id uuid references public.profiles (id) on delete set null,
  license_id uuid references public.licenses (id) on delete set null,
  attempts integer not null default 0,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, external_id),
  -- Testmodus nur mit fiktiven Adressen.
  check (provider <> 'test' or buyer_email is null
         or buyer_email ~ '@(example\.(com|org|net)|[a-z0-9.-]+\.(test|invalid))$')
);
create index purchase_events_status_idx on public.purchase_events (status, received_at desc);
create index purchase_events_email_idx on public.purchase_events (buyer_email) where status = 'awaiting_account';

create function private.process_purchase_event(p_id uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare e public.purchase_events; v_product public.products; v_user uuid; v_license public.licenses;
        v_months integer; v_note text;
begin
  select * into e from public.purchase_events where id = p_id for update;
  if not found or e.status in ('processed', 'ignored') then return coalesce(e.status, 'missing'); end if;
  update public.purchase_events set attempts = attempts + 1 where id = p_id;
  v_note := case when e.provider = 'test' then '[TESTMODUS] ' else '' end;

  select * into v_product from public.products where ablefy_product_ref = e.product_ref;
  if not found then
    update public.purchase_events set status = 'failed', error = 'unknown_product' where id = p_id;
    return 'failed';
  end if;
  v_months := coalesce(e.months, v_product.default_duration_months);

  select * into v_license from public.licenses
   where source = 'ablefy' and purchase_reference = e.purchase_ref and product_id = v_product.id
   order by created_at desc limit 1;

  if e.event_type in ('purchase', 'renewal') then
    v_user := coalesce(e.user_id, v_license.user_id, (
      select p.id from public.profiles p join auth.users u on u.id = p.id
       where lower(u.email) = lower(e.buyer_email) and u.email_confirmed_at is not null
         and p.account_kind = 'adult' and not p.is_demo and p.access_disabled_at is null
       limit 1));
    if v_user is null then
      update public.purchase_events set status = 'awaiting_account', error = null where id = p_id;
      return 'awaiting_account';
    end if;
    if v_license.id is null then
      insert into public.licenses (product_id, user_id, status, starts_at, ends_at, duration_months, source,
                                   purchase_reference, notes, activated_at, activated_by)
      values (v_product.id, v_user, 'active', now(), now() + make_interval(months => v_months), v_months, 'ablefy',
              e.purchase_ref, v_note || 'Kauf ' || e.provider || ' ' || e.external_id, now(), v_user)
      returning * into v_license;
    elsif e.event_type = 'renewal' then
      update public.licenses
         set ends_at = greatest(ends_at, now()) + make_interval(months => v_months),
             renewal_count = renewal_count + 1, last_renewed_at = now(),
             status = case when status = 'suspended' then 'active' else status end
       where id = v_license.id returning * into v_license;
    end if;
  elsif e.event_type = 'refund' then
    if v_license.id is null then
      update public.purchase_events set status = 'failed', error = 'license_not_found' where id = p_id;
      return 'failed';
    end if;
    update public.licenses set status = 'revoked', notes = left(coalesce(notes, '') || ' · Rückerstattung', 1000)
     where id = v_license.id;
  elsif e.event_type = 'expiry' then
    if v_license.id is null then
      update public.purchase_events set status = 'failed', error = 'license_not_found' where id = p_id;
      return 'failed';
    end if;
    update public.licenses set ends_at = greatest(starts_at + interval '1 second', least(ends_at, now()))
     where id = v_license.id;
  end if;
  -- Kündigung: Zugang läuft bis zum Ende der bezahlten Laufzeit weiter (nur protokolliert).

  update public.purchase_events
     set status = 'processed', error = null, processed_at = now(), buyer_email = null,
         user_id = coalesce(v_user, v_license.user_id), license_id = v_license.id
   where id = p_id;
  perform private.audit('integrations.' || e.event_type, 'purchase_events', p_id, null,
                        jsonb_build_object('provider', e.provider, 'license', v_license.id));
  return 'processed';
end;
$$;

-- Eingang (nur Service-Rolle, nach Prüfung der Signatur bzw. im Testmodus). Doppelte Ereignisse
-- werden erkannt und nicht erneut verarbeitet.
create function public.ingest_purchase_event(
  p_provider text, p_external_id text, p_event_type text, p_product_ref text, p_purchase_ref text,
  p_email text, p_occurred_at timestamptz default null, p_months integer default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid; v_status text;
begin
  insert into public.purchase_events (provider, external_id, event_type, product_ref, purchase_ref, buyer_email,
                                      months, occurred_at)
  values (p_provider, btrim(p_external_id), p_event_type, btrim(p_product_ref), btrim(p_purchase_ref),
          nullif(lower(btrim(coalesce(p_email, ''))), ''), p_months, p_occurred_at)
  on conflict (provider, external_id) do nothing
  returning id into v_id;
  if v_id is null then
    select id, status into v_id, v_status from public.purchase_events
     where provider = p_provider and external_id = btrim(p_external_id);
    return jsonb_build_object('id', v_id, 'status', v_status, 'duplicate', true);
  end if;
  v_status := private.process_purchase_event(v_id);
  return jsonb_build_object('id', v_id, 'status', v_status, 'duplicate', false);
end;
$$;

-- Nach Anmeldung/Bestätigung: wartende Käufe mit der eigenen, bestätigten E-Mail-Adresse übernehmen.
create function public.claim_my_purchases()
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare v_email text; r record; v_count integer := 0;
begin
  if auth.uid() is null or private.is_demo_user() or not private.account_active() then return 0; end if;
  select lower(u.email) into v_email from auth.users u join public.profiles p on p.id = u.id
   where u.id = auth.uid() and u.email_confirmed_at is not null and p.account_kind = 'adult';
  if v_email is null then return 0; end if;
  for r in select id from public.purchase_events where status = 'awaiting_account' and buyer_email = v_email loop
    update public.purchase_events set user_id = auth.uid() where id = r.id;
    if private.process_purchase_event(r.id) = 'processed' then v_count := v_count + 1; end if;
  end loop;
  return v_count;
end;
$$;

create function private.mask_email(p_email text)
returns text language sql immutable set search_path = '' as $$
  select case when p_email is null then null
              else left(split_part(p_email, '@', 1), 1) || '***@' || split_part(p_email, '@', 2) end
$$;

create function public.purchase_event_log(p_status text default null)
returns table (id uuid, provider text, external_id text, event_type text, product_ref text, product_key text,
               purchase_ref text, buyer text, status text, error text, attempts integer, license_id uuid,
               received_at timestamptz, processed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('licenses.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select e.id, e.provider, e.external_id, e.event_type, e.product_ref,
           (select p.key from public.products p where p.ablefy_product_ref = e.product_ref),
           e.purchase_ref, private.mask_email(e.buyer_email), e.status, e.error, e.attempts, e.license_id,
           e.received_at, e.processed_at
      from public.purchase_events e
     where p_status is null or e.status = p_status
     order by e.received_at desc
     limit 300;
end;
$$;

create function public.retry_purchase_event(p_id uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.has_permission('licenses.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.purchase_events where id = p_id and status in ('failed', 'awaiting_account', 'received')) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return private.process_purchase_event(p_id);
end;
$$;

create function public.ignore_purchase_event(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.has_permission('licenses.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.purchase_events set status = 'ignored', buyer_email = null, processed_at = now()
   where id = p_id and status in ('failed', 'awaiting_account', 'received');
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('integrations.ignored', 'purchase_events', p_id);
end;
$$;

-- Produktzuordnung (Kennung des Produkts beim Verkaufsanbieter).
create function public.set_product_ref(p_product uuid, p_ref text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_ref text := nullif(btrim(coalesce(p_ref, '')), '');
begin
  if not private.has_permission('licenses.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  if v_ref is not null and v_ref !~ '^[A-Za-z0-9_.:-]{1,120}$' then raise exception 'invalid' using errcode = '22023'; end if;
  if v_ref is not null and exists (select 1 from public.products where ablefy_product_ref = v_ref and id <> p_product) then
    raise exception 'ref taken' using errcode = 'RS410';
  end if;
  update public.products set ablefy_product_ref = v_ref where id = p_product;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('integrations.product_ref', 'products', p_product, null, jsonb_build_object('ref', v_ref));
end;
$$;

create function public.integration_products()
returns table (id uuid, key text, title jsonb, product_ref text, is_published boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('licenses.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select p.id, p.key, p.title, p.ablefy_product_ref, p.is_published from public.products p
                order by p.sort_order, p.key;
end;
$$;

-- -----------------------------------------------------------------------------
-- KI (standardmäßig aus). Schüler:innen erst nach erneuter Freigabe – per Prüfung hier gesperrt.
-- -----------------------------------------------------------------------------
insert into public.app_settings (key, value) values
  ('ai.chatbot', '{"enabled": false, "roles": []}'::jsonb),
  ('ai.moderation', '{"enabled": false}'::jsonb)
on conflict (key) do nothing;

create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('settings.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_key = 'learning.weekly_goal' then
    if jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}')::numeric not between 1 and 50
       or (p_value #>> '{}')::numeric <> trunc((p_value #>> '{}')::numeric) then
      raise exception 'invalid input' using errcode = '22023';
    end if;
  elsif p_key = 'growth.points' then
    if jsonb_typeof(p_value) <> 'object'
       or exists (select 1 from jsonb_each(p_value) e
                   where e.key not in ('content', 'module', 'goal', 'project_task', 'project')
                      or jsonb_typeof(e.value) <> 'number'
                      or (e.value #>> '{}')::numeric not between 0 and 100
                      or (e.value #>> '{}')::numeric <> trunc((e.value #>> '{}')::numeric)) then
      raise exception 'invalid input' using errcode = '22023';
    end if;
  elsif p_key = 'ai.chatbot' then
    if jsonb_typeof(p_value) <> 'object' or jsonb_typeof(p_value -> 'enabled') <> 'boolean'
       or jsonb_typeof(p_value -> 'roles') <> 'array'
       or exists (select 1 from jsonb_object_keys(p_value) k where k not in ('enabled', 'roles'))
       or exists (select 1 from jsonb_array_elements_text(p_value -> 'roles') r
                   where r not in ('teacher', 'parent', 'private_participant', 'admin')) then
      raise exception 'invalid input' using errcode = '22023';
    end if;
  elsif p_key = 'ai.moderation' then
    if jsonb_typeof(p_value) <> 'object' or jsonb_typeof(p_value -> 'enabled') <> 'boolean'
       or exists (select 1 from jsonb_object_keys(p_value) k where k <> 'enabled') then
      raise exception 'invalid input' using errcode = '22023';
    end if;
  else
    raise exception 'unknown setting' using errcode = '22023';
  end if;
  update public.app_settings set value = p_value, updated_by = auth.uid() where key = p_key;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('settings.updated', 'app_settings', null, null,
                        jsonb_build_object('key', p_key, 'value', p_value));
end;
$$;

-- Darf die Person den Assistenten nutzen? Nie für Schülerkonten (bis zur erneuten Freigabe).
create function private.ai_chat_allowed(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and private.account_active(p_user)
     and exists (select 1 from public.profiles p where p.id = p_user and p.account_kind = 'adult')
     and coalesce((select (s.value ->> 'enabled')::boolean from public.app_settings s where s.key = 'ai.chatbot'), false)
     and exists (
       select 1 from private.active_roles(p_user) r,
              jsonb_array_elements_text((select s.value -> 'roles' from public.app_settings s where s.key = 'ai.chatbot')) x
        where x = case when r.role_key in ('super_admin', 'content_manager', 'support', 'moderator', 'school_admin',
                                           'license_manager') then 'admin' else r.role_key end)
$$;

create function public.ai_chat_status()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.ai_chat_allowed()
$$;

-- Vor jeder Anfrage: Recht + Rate-Limit (20/Stunde). Es werden keine Gesprächsinhalte gespeichert.
create function public.ai_chat_begin()
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.ai_chat_allowed() then raise exception 'not allowed' using errcode = '42501'; end if;
  if not private.hit_rate_limit('ai_chat', auth.uid()::text, 20, 3600) then
    raise exception 'rate limited' using errcode = 'RS429';
  end if;
end;
$$;

-- KI-Hinweise für die Moderation: nur Kategorien, keine Texte, keine Namen; endgültige Entscheidungen
-- treffen Menschen. Nur Beiträge erwachsener Autor:innen werden geprüft (Schülertexte nie extern).
create table public.moderation_ai_flags (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  categories text[] not null check (categories <@ array['bullying', 'insult', 'discrimination', 'threat',
                                                        'inappropriate', 'personal_data', 'spam']),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  unique (target_type, target_id)
);

create function public.ai_moderation_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select (s.value ->> 'enabled')::boolean from public.app_settings s where s.key = 'ai.moderation'), false)
$$;

-- Nur Service-Rolle: prüft, ob der Text extern geprüft werden darf (erwachsene Autor:in, kein Demo).
create function public.ai_moderation_target(p_type text, p_id uuid)
returns table (body text) language sql stable security definer set search_path = '' as $$
  select x.body from (
    select p.body, p.author_id from public.community_posts p where p_type = 'post' and p.id = p_id
    union all
    select c.body, c.author_id from public.community_comments c where p_type = 'comment' and c.id = p_id) x
    join public.profiles pr on pr.id = x.author_id
   where public.ai_moderation_enabled() and pr.account_kind = 'adult' and not pr.is_demo
$$;

create function public.record_ai_flags(p_type text, p_id uuid, p_categories text[])
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.moderation_ai_flags (target_type, target_id, categories)
  select p_type, p_id, p_categories where cardinality(p_categories) > 0
  on conflict (target_type, target_id) do update
    set categories = excluded.categories, created_at = now(), reviewed_at = null, reviewed_by = null
$$;

-- Prüfliste für die Moderation: noch sichtbare Inhalte mit KI-Hinweis, ohne Namen der Autor:innen.
create function public.ai_flag_queue()
returns table (target_type text, target_id uuid, post_id uuid, group_id uuid, body text, categories text[],
               flagged_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('moderation.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select f.target_type, f.target_id, coalesce(c.post_id, p.id), coalesce(p.group_id, cp.group_id),
           coalesce(p.body, c.body), f.categories, f.created_at
      from public.moderation_ai_flags f
      left join public.community_posts p on f.target_type = 'post' and p.id = f.target_id
      left join public.community_comments c on f.target_type = 'comment' and c.id = f.target_id
      left join public.community_posts cp on cp.id = c.post_id
     where f.reviewed_at is null and coalesce(p.status, c.status) in ('published', 'pending')
     order by f.created_at desc
     limit 100;
end;
$$;

create function public.dismiss_ai_flag(p_type text, p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.has_permission('moderation.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.moderation_ai_flags set reviewed_at = now(), reviewed_by = auth.uid()
   where target_type = p_type and target_id = p_id and reviewed_at is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.audit('moderation.ai_flag_reviewed', 'moderation_ai_flags', p_id);
end;
$$;

create function public.ai_flags_for(p_ids uuid[])
returns table (target_type text, target_id uuid, categories text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('moderation.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select f.target_type, f.target_id, f.categories from public.moderation_ai_flags f
                where f.target_id = any(p_ids);
end;
$$;

-- -----------------------------------------------------------------------------
-- RLS und Rechte
-- -----------------------------------------------------------------------------
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.purchase_events enable row level security;
alter table public.moderation_ai_flags enable row level security;
alter table private.delivery_queue enable row level security;
revoke all on table public.notifications, public.notification_preferences, public.push_subscriptions,
  public.purchase_events, public.moderation_ai_flags from public, anon, authenticated;
revoke all on table private.delivery_queue from public, anon, authenticated;

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private' and p.proname in (
       'notification_category', 'can_receive_external', 'notify_user', 'on_message_insert', 'on_project_task',
       'on_license_change', 'on_class_assignment', 'scope_candidates', 'on_event_status', 'on_survey_status',
       'process_purchase_event', 'mask_email', 'ai_chat_allowed')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
  -- Für angemeldete Personen.
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       'my_notifications', 'notification_unread_count', 'mark_notifications_read', 'my_notification_settings',
       'set_notification_setting', 'save_push_subscription', 'delete_push_subscription', 'send_admin_notice',
       'claim_my_purchases', 'purchase_event_log', 'retry_purchase_event', 'ignore_purchase_event',
       'set_product_ref', 'integration_products', 'ai_chat_status', 'ai_chat_begin', 'ai_flags_for', 'ai_flag_queue',
       'dismiss_ai_flag',
       'admin_set_setting')
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
  -- Nur für den Server mit Service-Rolle (Zeitpläne, Versand, Eingang von Käufen, KI-Moderation).
  for r in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       'claim_deliveries', 'finish_delivery', 'push_targets', 'remove_push_endpoint', 'run_scheduled_jobs',
       'collect_expired_support_files', 'cleanup_notifications', 'ingest_purchase_event', 'ai_moderation_enabled',
       'ai_moderation_target', 'record_ai_flags')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;
end;
$$;
