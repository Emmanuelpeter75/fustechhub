-- 20261210130000_admin_overview.sql
-- Overview numbers, student list and suspension for the admin dashboard.

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_activity jsonb;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb) into v_activity
  from (
    select kind, name, at from (
      select 'student_registered' as kind, p.full_name as name, p.profile_completed_at as at
        from public.profiles p where p.profile_completed_at is not null
      union all
      select 'listing_submitted', l.title, l.created_at from public.accommodation_listings l
        where l.agent_id is not null
      union all
      select 'listing_approved', l.title, l.approved_at from public.accommodation_listings l
        where l.approved_at is not null
      union all
      select case when u.publisher_role = 'hod' then 'hod_update_published' else 'admin_update_published' end,
             u.title, u.created_at from public.updates u
      union all
      select g.kind, g.subject_name, g.created_at from public.admin_activity_log g
        where g.kind in ('student_suspended', 'student_reactivated', 'hod_accepted', 'hod_revoked')
    ) s
    where at is not null
    order by at desc limit 12
  ) x;

  return jsonb_build_object(
    'students', (select count(*) from public.profiles where profile_completed_at is not null),
    'listings', (select count(*) from public.accommodation_listings where is_published),
    'updates', (select count(*) from public.updates),
    'hods', (select count(*) from public.hod_appointments where status = 'active'),
    'pending_listings', (select count(*) from public.accommodation_listings where not is_published),
    'activity', v_activity
  );
end;
$$;

create or replace function public.admin_list_students(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, full_name text, username text, avatar_url text, email text, faculty text,
  department text, level text, status text, is_hod boolean, hod_department text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select p.id, p.full_name, p.username, p.avatar_url, u.email::text, p.faculty, p.department,
         p.level::text, p.status,
         (h.id is not null), h.department
  from public.profiles p
  left join auth.users u on u.id = p.id
  left join public.hod_appointments h on h.student_id = p.id and h.status = 'active'
  where p.profile_completed_at is not null
    and (v_q is null
         or p.full_name ilike '%' || v_q || '%'
         or p.username ilike '%' || v_q || '%'
         or u.email ilike '%' || v_q || '%'
         or p.department ilike '%' || v_q || '%')
  order by p.full_name
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

create or replace function public.admin_set_student_status(p_student_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'Invalid status.' using errcode = '22023';
  end if;

  perform set_config('fustechhub.admin_status_change', 'on', true);

  update public.profiles
  set status = p_status,
      suspended_at = case when p_status = 'suspended' then now() else null end
  where id = p_student_id
  returning full_name into v_name;

  if not found then
    raise exception 'Student not found.' using errcode = 'P0002';
  end if;

  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values (case when p_status = 'suspended' then 'student_suspended' else 'student_reactivated' end,
          v_name, auth.uid());
end;
$$;

revoke all on function public.admin_overview(), public.admin_list_students(text, int, int),
  public.admin_set_student_status(uuid, text) from public, anon;
grant execute on function public.admin_overview(), public.admin_list_students(text, int, int),
  public.admin_set_student_status(uuid, text) to authenticated;
