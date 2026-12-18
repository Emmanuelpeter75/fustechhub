-- supabase/migrations/20261218000000_profile_campus.sql (NEW)
-- Campus location. FUSTECH Epe has no campus of its own yet, so each student is hosted at one of three campuses.
-- Students pick it when completing their profile. It is shown on public profiles and can be used as a Find Students filter.

alter table public.profiles add column if not exists campus text;

-- Only the three allowed campuses (or empty for students who have not chosen yet).
alter table public.profiles drop constraint if exists profiles_campus_values;
alter table public.profiles
  add constraint profiles_campus_values
    check (campus is null or campus in ('YABATECH', 'LASUED', 'LASU EPE'));

-- Required to complete a profile, and cannot be removed once chosen.
-- This is a trigger instead of a table check so that older profiles can still change other settings
-- (Anonymous Mode, WhatsApp visibility) before their owner picks a campus.
create or replace function public.profiles_require_campus()
returns trigger
language plpgsql
as $$
begin
  if new.campus is null then
    if tg_op = 'INSERT' and new.profile_completed_at is not null then
      raise exception 'Please choose your campus.' using errcode = '23514';
    end if;
    if tg_op = 'UPDATE' then
      if old.campus is not null then
        raise exception 'Your campus cannot be removed. Please choose one.' using errcode = '23514';
      end if;
      if old.profile_completed_at is null and new.profile_completed_at is not null then
        raise exception 'Please choose your campus.' using errcode = '23514';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_require_campus on public.profiles;
create trigger profiles_require_campus
  before insert or update on public.profiles
  for each row execute function public.profiles_require_campus();

-- Directory view: campus is appended as the last column so the existing column order is unchanged.
-- Like gender, it is hidden while a student is in Anonymous Mode.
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
  case when p.anonymous_mode then null else p.gender end as gender,
  case when p.anonymous_mode then null else p.campus end as campus
from public.profiles p
where p.profile_completed_at is not null
  and p.id is distinct from auth.uid()
  and not public.is_blocked_between(auth.uid(), p.id);

revoke all on public.student_directory from anon;
grant select on public.student_directory to authenticated;

-- Find Students search with a campus filter. The old 9-argument version is replaced.
drop function if exists public.search_student_directory(text, text, text, text, text, text[], text, int, int);

create or replace function public.search_student_directory(
  p_search text default null,
  p_faculty text default null,
  p_department text default null,
  p_level text default null,
  p_gender text default null,
  p_hobbies text[] default null,
  p_sort text default 'recent',
  p_limit int default 20,
  p_offset int default 0,
  p_campus text default null
)
returns table (
  id uuid,
  username text,
  full_name text,
  avatar_url text,
  faculty text,
  department text,
  level text,
  gender text,
  bio text,
  hobbies text[],
  anonymous_mode boolean,
  whatsapp_available boolean,
  created_at timestamptz,
  total_count bigint,
  campus text
)
language sql
stable
set search_path = public
as $$
  with term as (
    select nullif(lower(btrim(regexp_replace(coalesce(p_search, ''), '^@', ''))), '') as q
  ),
  matched as (
    select sd.*
    from public.student_directory sd
    cross join term
    where sd.id is distinct from auth.uid()
      and (term.q is null
           or position(term.q in lower(coalesce(sd.full_name, ''))) > 0
           or position(term.q in lower(coalesce(sd.username, ''))) > 0)
      and (p_faculty is null or sd.faculty = p_faculty)
      and (p_department is null or sd.department = p_department)
      and (p_level is null or sd.level = p_level)
      and (p_gender is null or sd.gender = p_gender)
      and (p_campus is null or sd.campus = p_campus)
      and (
        p_hobbies is null
        or cardinality(p_hobbies) = 0
        or exists (
          select 1
          from unnest(sd.hobbies) as h
          where lower(btrim(h)) = any (
            select lower(btrim(x)) from unnest(p_hobbies) as x
          )
        )
      )
  )
  select
    m.id, m.username, m.full_name, m.avatar_url, m.faculty, m.department,
    m.level, m.gender, m.bio, m.hobbies, m.anonymous_mode, m.whatsapp_available,
    m.created_at,
    count(*) over () as total_count,
    m.campus
  from matched m
  order by
    case when p_sort = 'az' then null else m.created_at end desc nulls last,
    case when p_sort = 'az' then m.full_name end asc nulls last,
    m.id
  limit greatest(p_limit, 1)
  offset greatest(p_offset, 0);
$$;

revoke all on function public.search_student_directory(text, text, text, text, text, text[], text, int, int, text) from public, anon;
grant execute on function public.search_student_directory(text, text, text, text, text, text[], text, int, int, text) to authenticated;
