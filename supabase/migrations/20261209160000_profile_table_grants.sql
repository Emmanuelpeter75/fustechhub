-- supabase/migrations/20261209160000_profile_table_grants.sql
-- New migration. Grants the signed-in role access to the tables the profile,
-- settings and block features use. Row Level Security still limits every
-- request to the signed-in student's own rows.

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.profile_contacts to authenticated;
grant select, insert, delete on public.user_blocks to authenticated;