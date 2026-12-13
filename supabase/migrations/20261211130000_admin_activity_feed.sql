-- 20261211130000_admin_activity_feed.sql
-- Admin overview: a longer activity feed the admin can browse by period and clear.
-- Clearing hides an item from the feed only. The students, listings and updates behind it are untouched.

create table public.admin_dismissed_activity (
  key text primary key,
  dismissed_by uuid,
  dismissed_at timestamptz not null default now()
);

alter table public.admin_dismissed_activity enable row level security;
revoke all on public.admin_dismissed_activity from anon, authenticated;

-- Every item has a stable key (kind + source id + time) so a dismissal always matches the same event.
create or replace function public.admin_recent_activity(p_days int default 31)
returns table (key text, kind text, name text, at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 31), 1), 62));
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select s.key, s.kind, s.name, s.at
  from (
    select 'student_registered:' || p.id::text as key, 'student_registered'::text as kind,
           p.full_name as name, p.profile_completed_at as at
      from public.profiles p where p.profile_completed_at is not null
    union all
    select 'listing_submitted:' || l.id::text, 'listing_submitted', l.title, l.created_at
      from public.accommodation_listings l where l.agent_id is not null
    union all
    select 'listing_approved:' || l.id::text || ':' || extract(epoch from l.approved_at)::text,
           'listing_approved', l.title, l.approved_at
      from public.accommodation_listings l where l.approved_at is not null
    union all
    select 'change_requested:' || r.id::text,
           case r.kind when 'edit' then 'edit_requested' else 'deletion_requested' end,
           l.title, r.created_at
      from public.listing_change_requests r join public.accommodation_listings l on l.id = r.listing_id
    union all
    select 'agent_registered:' || a.id::text, 'agent_registered', a.name, a.created_at
      from public.accommodation_agents a where a.user_id is not null
    union all
    select 'update:' || u.id::text,
           case when u.publisher_role = 'hod' then 'hod_update_published' else 'admin_update_published' end,
           u.title, u.created_at
      from public.updates u
    union all
    select 'log:' || g.id::text, g.kind, g.subject_name, g.created_at
      from public.admin_activity_log g
      where g.kind in ('student_suspended', 'student_reactivated', 'hod_accepted', 'hod_revoked',
                       'listing_rejected', 'edit_approved', 'edit_rejected',
                       'deletion_approved', 'deletion_rejected')
  ) s
  where s.at is not null
    and s.at >= v_since
    and not exists (select 1 from public.admin_dismissed_activity d where d.key = s.key)
  order by s.at desc
  limit 500;
end;
$$;

create or replace function public.admin_dismiss_activity(p_keys text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_keys is null or coalesce(array_length(p_keys, 1), 0) = 0 then
    return;
  end if;
  if array_length(p_keys, 1) > 500 then
    raise exception 'Too many items at once.' using errcode = '22023';
  end if;

  insert into public.admin_dismissed_activity (key, dismissed_by)
  select distinct k, auth.uid() from unnest(p_keys) k where char_length(k) between 3 and 120
  on conflict (key) do nothing;
end;
$$;

-- The overview now returns the counts only; the feed has its own function above.
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'students', (select count(*) from public.profiles where profile_completed_at is not null),
    'listings', (select count(*) from public.accommodation_listings where status = 'published'),
    'updates', (select count(*) from public.updates),
    'hods', (select count(*) from public.hod_appointments where status = 'active'),
    'pending_listings', (select count(*) from public.accommodation_listings where status = 'pending')
                        + (select count(*) from public.listing_change_requests where status = 'pending')
  );
end;
$$;

revoke all on function public.admin_recent_activity(int), public.admin_dismiss_activity(text[]),
  public.admin_overview() from public, anon;
grant execute on function public.admin_recent_activity(int), public.admin_dismiss_activity(text[]),
  public.admin_overview() to authenticated;
