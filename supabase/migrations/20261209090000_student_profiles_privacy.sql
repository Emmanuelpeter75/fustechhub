-- supabase/migrations/20261209090000_student_profiles_privacy.sql
-- New migration. Do not edit 20261208120000_homepage_content.sql.

-- 1. Remove unapproved additions
drop table if exists public.campus_places;

-- 2. Drop every existing policy on profiles (the old public read exposed full rows)
do $$
declare
  policy_row record;
begin
  for policy_row in
    select policyname from pg_policies where schemaname = 'public' and tablename = 'profiles'
  loop
    execute format('drop policy if exists %I on public.profiles', policy_row.policyname);
  end loop;
end $$;

-- 3. Remove the invented discoverable flag
alter table public.profiles drop column if exists is_discoverable;

-- 4. Student profile fields
alter table public.profiles
  add column if not exists username text,
  add column if not exists faculty text,
  add column if not exists whatsapp_visible boolean not null default false,
  add column if not exists hobbies text[] not null default '{}',
  add column if not exists anonymous_mode boolean not null default false,
  add column if not exists profile_completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.profiles
  add constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9_]{3,20}$') not valid,
  add constraint profiles_level_values
    check (level is null or level in ('100 Level', '200 Level', '300 Level', '400 Level', '500 Level')) not valid,
  add constraint profiles_hobby_limit
    check (cardinality(hobbies) <= 5) not valid,
  add constraint profiles_bio_length
    check (bio is null or char_length(bio) <= 200) not valid,
  add constraint profiles_completed_fields
    check (
      profile_completed_at is null
      or (
        username is not null
        and faculty is not null
        and department is not null
        and level is not null
        and bio is not null
        and avatar_url is not null
      )
    ) not valid;

create unique index if not exists profiles_username_key on public.profiles (username);

-- 5. Profile RLS: owner only. Public reads go through student_directory.
alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 6. Private WhatsApp contact (never returned in public queries)
create table if not exists public.profile_contacts (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  whatsapp_number text not null check (whatsapp_number ~ '^\+[1-9][0-9]{7,14}$'),
  updated_at timestamptz not null default now()
);

alter table public.profile_contacts enable row level security;

create policy "profile_contacts_select_own" on public.profile_contacts
  for select to authenticated using ((select auth.uid()) = profile_id);

create policy "profile_contacts_insert_own" on public.profile_contacts
  for insert to authenticated with check ((select auth.uid()) = profile_id);

create policy "profile_contacts_update_own" on public.profile_contacts
  for update to authenticated
  using ((select auth.uid()) = profile_id)
  with check ((select auth.uid()) = profile_id);

-- 7. Blocks (one row per blocker/blocked pair)
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

alter table public.user_blocks enable row level security;

create policy "user_blocks_select_own" on public.user_blocks
  for select to authenticated using ((select auth.uid()) = blocker_id);

create policy "user_blocks_insert_own" on public.user_blocks
  for insert to authenticated with check ((select auth.uid()) = blocker_id);

create policy "user_blocks_delete_own" on public.user_blocks
  for delete to authenticated using ((select auth.uid()) = blocker_id);

-- 8. Helper: true if either user has blocked the other
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_blocks ub
    where (ub.blocker_id = a and ub.blocked_id = b)
       or (ub.blocker_id = b and ub.blocked_id = a)
  );
$$;

revoke all on function public.is_blocked_between(uuid, uuid) from public;

-- 9. Public student directory.
-- Runs with the view owner's rights so it can read profiles safely, and exposes only the columns below.
create or replace view public.student_directory as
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
  p.created_at
from public.profiles p
where p.profile_completed_at is not null
  and not public.is_blocked_between(auth.uid(), p.id);

grant select on public.student_directory to anon, authenticated;

-- 10. Username availability (returns only true/false)
create or replace function public.is_username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1
    from public.profiles p
    where p.username = candidate
      and p.id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
  );
$$;

revoke all on function public.is_username_available(text) from public, anon;
grant execute on function public.is_username_available(text) to authenticated;

-- 11. WhatsApp contact for a signed-in viewer. Returns null unless visible and not blocked.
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
    and p.profile_completed_at is not null;

  return contact_number;
end;
$$;

revoke all on function public.get_whatsapp_contact(uuid) from public, anon;
grant execute on function public.get_whatsapp_contact(uuid) to authenticated;