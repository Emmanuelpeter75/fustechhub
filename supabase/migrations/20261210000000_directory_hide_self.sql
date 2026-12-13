-- supabase/migrations/20261210000000_directory_hide_self.sql
-- New migration. Hides the signed-in student from the student directory.
-- Find Students, search and Home all read this view, so one change covers all three.
-- Column list and order match 20261209120000_profile_gender.sql.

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
  and p.id is distinct from auth.uid()
  and not public.is_blocked_between(auth.uid(), p.id);

-- Keep the grants from 20261209170000: signed-in students only.
revoke all on public.student_directory from anon;
grant select on public.student_directory to authenticated;