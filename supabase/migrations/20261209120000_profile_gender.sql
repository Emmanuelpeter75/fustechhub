alter table public.profiles add column if not exists gender text;

alter table public.profiles
  add constraint profiles_gender_values
    check (gender is null or gender in ('Male', 'Female')) not valid;

alter table public.profiles drop constraint if exists profiles_completed_fields;

alter table public.profiles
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
        and gender is not null
      )
    ) not valid;

-- gender is added as the last column so existing view columns keep their order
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
  p.created_at,
  case when p.anonymous_mode then null else p.gender end as gender
from public.profiles p
where p.profile_completed_at is not null
  and not public.is_blocked_between(auth.uid(), p.id);