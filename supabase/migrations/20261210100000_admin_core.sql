-- 20261210100000_admin_core.sql
-- Admin authentication (account + Admin Key verified on the server) and student suspension.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- admin tables
create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- The Admin Key is stored only as a bcrypt hash.
create table public.admin_credentials (
  user_id uuid primary key references public.admin_users (user_id) on delete cascade,
  key_hash text not null,
  updated_at timestamptz not null default now()
);

-- One row per browser session that has entered the Admin Key correctly.
create table public.admin_verified_sessions (
  session_id uuid primary key,
  user_id uuid not null references public.admin_users (user_id) on delete cascade,
  verified_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table public.admin_key_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  attempted_at timestamptz not null default now()
);

create table public.admin_activity_log (
  id bigint generated always as identity primary key,
  kind text not null,
  subject_name text,
  actor_id uuid,
  created_at timestamptz not null default now()
);

-- Nobody reads or writes these directly. Only the functions below touch them.
alter table public.admin_users enable row level security;
alter table public.admin_credentials enable row level security;
alter table public.admin_verified_sessions enable row level security;
alter table public.admin_key_attempts enable row level security;
alter table public.admin_activity_log enable row level security;

revoke all on public.admin_users, public.admin_credentials, public.admin_verified_sessions,
  public.admin_key_attempts, public.admin_activity_log from anon, authenticated;

-- ---------------------------------------------------------------- helpers
create or replace function public.current_session_id()
returns uuid
language sql
stable
as $$
  select nullif(auth.jwt() ->> 'session_id', '')::uuid
$$;

-- True only for an admin account whose current session has passed the Admin Key check.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_verified_sessions s
    join public.admin_users a on a.user_id = s.user_id
    where s.session_id = public.current_session_id()
      and s.user_id = auth.uid()
      and s.expires_at > now()
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------- Admin Key
create or replace function public.verify_admin_key(p_key text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid := public.current_session_id();
  v_hash text;
begin
  if v_uid is null or v_sid is null or p_key is null then
    return false;
  end if;

  delete from public.admin_key_attempts where attempted_at < now() - interval '1 day';

  -- Lock out after 5 failures in 15 minutes.
  if (select count(*) from public.admin_key_attempts
      where user_id = v_uid and attempted_at > now() - interval '15 minutes') >= 5 then
    return false;
  end if;

  select c.key_hash into v_hash
  from public.admin_credentials c
  join public.admin_users a on a.user_id = c.user_id
  where c.user_id = v_uid;

  if v_hash is null or extensions.crypt(p_key, v_hash) <> v_hash then
    insert into public.admin_key_attempts (user_id) values (v_uid);
    return false;
  end if;

  delete from public.admin_key_attempts where user_id = v_uid;
  delete from public.admin_verified_sessions where user_id = v_uid and expires_at < now();

  insert into public.admin_verified_sessions (session_id, user_id, expires_at)
  values (v_sid, v_uid, now() + interval '8 hours')
  on conflict (session_id) do update
    set verified_at = now(), expires_at = excluded.expires_at;

  return true;
end;
$$;

revoke all on function public.verify_admin_key(text) from public, anon;
grant execute on function public.verify_admin_key(text) to authenticated;

create or replace function public.change_admin_key(p_current text, p_new text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  if p_new is null or char_length(p_new) < 12 then
    raise exception 'The new Admin Key must be at least 12 characters.' using errcode = '22023';
  end if;

  select key_hash into v_hash from public.admin_credentials where user_id = v_uid;

  if v_hash is null or extensions.crypt(coalesce(p_current, ''), v_hash) <> v_hash then
    raise exception 'The current Admin Key is incorrect.' using errcode = '28000';
  end if;

  update public.admin_credentials
  set key_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), updated_at = now()
  where user_id = v_uid;

  -- Other browsers must enter the new key.
  delete from public.admin_verified_sessions
  where user_id = v_uid and session_id <> public.current_session_id();
end;
$$;

revoke all on function public.change_admin_key(text, text) from public, anon;
grant execute on function public.change_admin_key(text, text) to authenticated;

create or replace function public.admin_logout()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.admin_verified_sessions where session_id = public.current_session_id();
$$;

revoke all on function public.admin_logout() from public, anon;
grant execute on function public.admin_logout() to authenticated;

-- One-time setup, run by the project owner in the SQL Editor. Not callable from the app.
create or replace function public.bootstrap_admin(p_email text, p_key text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid;
begin
  if p_key is null or char_length(p_key) < 12 then
    raise exception 'The Admin Key must be at least 12 characters.';
  end if;

  select id into v_uid from auth.users where lower(email) = lower(p_email);
  if v_uid is null then
    raise exception 'No auth user with that email. Create the user in Authentication first.';
  end if;

  insert into public.admin_users (user_id) values (v_uid) on conflict do nothing;

  insert into public.admin_credentials (user_id, key_hash)
  values (v_uid, extensions.crypt(p_key, extensions.gen_salt('bf', 10)))
  on conflict (user_id) do update set key_hash = excluded.key_hash, updated_at = now();
end;
$$;

revoke all on function public.bootstrap_admin(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- suspension
alter table public.profiles
  add column if not exists status text not null default 'active',
  add column if not exists suspended_at timestamptz;

alter table public.profiles
  add constraint profiles_status_values check (status in ('active', 'suspended'));

-- A student can never change their own status. Only the admin function below sets the flag.
create or replace function public.profiles_protect_status()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'active';
    new.suspended_at := null;
  elsif (new.status is distinct from old.status or new.suspended_at is distinct from old.suspended_at)
    and coalesce(current_setting('fustechhub.admin_status_change', true), '') <> 'on' then
    raise exception 'Account status can only be changed by an administrator.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_status
  before insert or update on public.profiles
  for each row execute function public.profiles_protect_status();

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.status = 'suspended'
  );
$$;

revoke all on function public.is_active_user() from public, anon;
grant execute on function public.is_active_user() to authenticated;

-- Restrictive policies apply on top of the existing ones: a suspended student gets nothing.
create policy profiles_active_only_insert on public.profiles
  as restrictive for insert to authenticated with check (public.is_active_user());
create policy profiles_active_only_update on public.profiles
  as restrictive for update to authenticated
  using (public.is_active_user()) with check (public.is_active_user());
create policy profile_contacts_active_only on public.profile_contacts
  as restrictive for all to authenticated
  using (public.is_active_user()) with check (public.is_active_user());
create policy user_blocks_active_only on public.user_blocks
  as restrictive for all to authenticated
  using (public.is_active_user()) with check (public.is_active_user());

-- Lets the app show the Account Suspended page. Works for suspended accounts.
create or replace function public.get_my_account_status()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.status from public.profiles p where p.id = auth.uid()), 'none');
$$;

revoke all on function public.get_my_account_status() from public, anon;
grant execute on function public.get_my_account_status() to authenticated;

-- Directory: hide suspended students, and show nothing to a suspended viewer.
-- Same columns and order as 20261210000000_directory_hide_self.sql.
create or replace view public.student_directory
with (security_invoker = false)
as
select
  p.id,
  case when p.anonymous_mode then null else p.username end as username,
  case when p.anonymous_mode then 'Anonymous Student' else p.full_name end as full_name,
  case when p.anonymous_mode then null else p.avatar_url end as avatar_url,
  p.faculty,
  p.department,
  p.level,
  case when p.anonymous_mode then null else p.bio end as bio,
  case when p.anonymous_mode then '{}'::text[] else p.hobbies end as hobbies,
  p.anonymous_mode,
  (p.whatsapp_visible and not p.anonymous_mode) as whatsapp_available,
  p.created_at,
  case when p.anonymous_mode then null else p.gender end as gender
from public.profiles p
where p.profile_completed_at is not null
  and p.status = 'active'
  and p.id is distinct from auth.uid()
  and public.is_active_user()
  and not public.is_blocked_between(auth.uid(), p.id);

revoke all on public.student_directory from anon;
grant select on public.student_directory to authenticated;

-- WhatsApp contact: same rules as before, plus suspension.
create or replace function public.get_whatsapp_contact(target_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  contact_number text;
begin
  if viewer is null then
    raise exception 'Sign in to contact students.' using errcode = '42501';
  end if;

  if not public.is_active_user() then
    raise exception 'Your account is suspended.' using errcode = '42501';
  end if;

  if viewer = target_id or public.is_blocked_between(viewer, target_id) then
    return null;
  end if;

  select c.whatsapp_number
    into contact_number
  from public.profile_contacts c
  join public.profiles p on p.id = c.profile_id
  where c.profile_id = target_id
    and p.whatsapp_visible
    and not p.anonymous_mode
    and p.status = 'active'
    and p.profile_completed_at is not null;

  return contact_number;
end;
$$;

revoke all on function public.get_whatsapp_contact(uuid) from public, anon;
grant execute on function public.get_whatsapp_contact(uuid) to authenticated;
