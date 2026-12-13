-- supabase/migrations/20261209190000_profile_settings.sql
-- New migration. Supports My Profile and General Settings.

-- Theme preference follows the account. "system" is the default.
alter table public.profiles
  add column if not exists theme_preference text not null default 'system';

alter table public.profiles
  add constraint profiles_theme_preference_values
    check (theme_preference in ('light', 'dark', 'system')) not valid;

-- Blocked accounts for the signed-in student only (names and photos).
create or replace function public.list_blocked_students()
returns table (id uuid, full_name text, username text, avatar_url text, blocked_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.full_name, p.username, p.avatar_url, ub.created_at
  from public.user_blocks ub
  join public.profiles p on p.id = ub.blocked_id
  where ub.blocker_id = auth.uid()
  order by ub.created_at desc;
$$;

revoke all on function public.list_blocked_students() from public, anon;
grant execute on function public.list_blocked_students() to authenticated;