-- Find Students: case-insensitive hobby matching and one search function.
-- Replaces get_student_hobby_options from 20261209140000.

create or replace function public.get_student_hobby_options()
returns text[]
language sql
stable
set search_path = public
as $$
  select coalesce(array_agg(hobby order by hobby), '{}'::text[])
  from (
    select min(btrim(h)) as hobby
    from public.student_directory sd
    cross join lateral unnest(sd.hobbies) as h
    where btrim(h) <> ''
    group by lower(btrim(h))
  ) grouped;
$$;

create or replace function public.search_student_directory(
  p_search text default null,
  p_faculty text default null,
  p_department text default null,
  p_level text default null,
  p_gender text default null,
  p_hobbies text[] default null,
  p_sort text default 'recent',
  p_limit int default 20,
  p_offset int default 0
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
  total_count bigint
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
    where (term.q is null
           or position(term.q in lower(coalesce(sd.full_name, ''))) > 0
           or position(term.q in lower(coalesce(sd.username, ''))) > 0)
      and (p_faculty is null or sd.faculty = p_faculty)
      and (p_department is null or sd.department = p_department)
      and (p_level is null or sd.level = p_level)
      and (p_gender is null or sd.gender = p_gender)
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
    count(*) over () as total_count
  from matched m
  order by
    case when p_sort = 'az' then null else m.created_at end desc nulls last,
    case when p_sort = 'az' then m.full_name end asc nulls last,
    m.id
  limit greatest(p_limit, 1)
  offset greatest(p_offset, 0);
$$;

revoke all on function public.search_student_directory(text, text, text, text, text, text[], text, int, int) from public;
grant execute on function public.search_student_directory(text, text, text, text, text, text[], text, int, int) to anon, authenticated;