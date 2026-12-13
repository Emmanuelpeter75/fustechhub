-- Find Students: hobby options and Block User
-- Hobby options come from student_directory, so Anonymous Mode and blocks apply.

create or replace function public.get_student_hobby_options()
returns text[]
language sql
stable
set search_path = public
as $$
  select coalesce(array_agg(distinct hobby order by hobby), '{}'::text[])
  from public.student_directory sd
  cross join lateral unnest(sd.hobbies) as hobby
  where btrim(hobby) <> '';
$$;

revoke all on function public.get_student_hobby_options() from public;
grant execute on function public.get_student_hobby_options() to anon, authenticated;

-- Blocks are written as the signed-in user. The user_blocks owner policy
-- ensures blocker_id can only be auth.uid().
create or replace function public.block_student(target_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to block a student.' using errcode = '42501';
  end if;

  insert into public.user_blocks (blocker_id, blocked_id)
  values (auth.uid(), target_id)
  on conflict do nothing;
end;
$$;

revoke all on function public.block_student(uuid) from public, anon;
grant execute on function public.block_student(uuid) to authenticated;