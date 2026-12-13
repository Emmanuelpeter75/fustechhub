-- supabase/migrations/20261209180000_directory_block_check.sql
-- New migration. Fixes "permission denied for function is_blocked_between"
-- and keeps the Find Students directory members-only.

-- 1. The directory view runs with the owner's rights, so students never need
--    direct access to profiles beyond their own row.
alter view public.student_directory set (security_invoker = false);

-- 2. Block checks only answer for the signed-in student's own blocks.
--    A student can ask "is this person blocked with me?" but not
--    "are these two other people blocked?"
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.uid() = a or auth.uid() = b, false)
    and exists (
      select 1
      from public.user_blocks ub
      where (ub.blocker_id = a and ub.blocked_id = b)
         or (ub.blocker_id = b and ub.blocked_id = a)
    );
$$;

grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

-- 3. Members-only directory (repeats the previous migration so this one stands alone).
revoke select on public.student_directory from anon;
revoke execute on function public.search_student_directory(text, text, text, text, text, text[], text, int, int) from anon;
revoke execute on function public.get_student_hobby_options() from anon;
grant select on public.student_directory to authenticated;