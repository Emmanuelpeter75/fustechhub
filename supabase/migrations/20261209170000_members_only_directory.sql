-- supabase/migrations/20261209170000_members_only_directory.sql
-- New migration. Find Students is for signed-in students only.

-- Run the directory view with the owner's rights, as originally intended.
-- Only the columns in the view are exposed, and blocks are still applied.
alter view public.student_directory set (security_invoker = false);

-- Signed-out visitors (the anon role) get no directory access.
revoke select on public.student_directory from anon;
revoke execute on function public.search_student_directory(text, text, text, text, text, text[], text, int, int) from anon;
revoke execute on function public.get_student_hobby_options() from anon;

grant select on public.student_directory to authenticated;