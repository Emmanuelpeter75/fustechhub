-- 20261211090000_hobby_search_and_members_only.sql
-- 1. Hobby filter: a searchable, capped list ordered by how many students share each hobby.
-- 2. The whole site is for signed-in students, so anonymous reads of site content are removed.

-- The old function returned every hobby in one list. It is no longer used.
drop function if exists public.get_student_hobby_options();

create or replace function public.search_hobby_options(p_query text default null, p_limit int default 12)
returns table (hobby text, student_count bigint)
language sql
stable
set search_path = public
as $$
  with q as (select nullif(btrim(coalesce(p_query, '')), '') as term)
  select min(btrim(h)) as hobby, count(distinct sd.id) as student_count
  from public.student_directory sd
  cross join lateral unnest(sd.hobbies) as h
  cross join q
  where btrim(h) <> ''
    and (q.term is null
         or h ilike '%' || replace(replace(replace(q.term, '\', '\\'), '%', '\%'), '_', '\_') || '%')
  group by lower(btrim(h))
  order by count(distinct sd.id) desc, lower(btrim(h))
  limit least(greatest(p_limit, 1), 30);
$$;

revoke all on function public.search_hobby_options(text, int) from public, anon;
grant execute on function public.search_hobby_options(text, int) to authenticated;

-- Members only: signed-out visitors can no longer read site content through the API either.
revoke select on public.updates from anon;
revoke select on public.accommodation_listings from anon;
