-- 20261215000000_agent_management_push.sql
-- 1. Agent suspension (blocks sign-in, hides listings).
-- 2. Admin agent directory.
-- 3. Push subscriptions for opted-in students.

-- ---------------------------------------------------------------- agent status
alter table public.accommodation_agents
  add column if not exists status text not null default 'active',
  add column if not exists suspended_at timestamptz;

alter table public.accommodation_agents
  drop constraint if exists accommodation_agents_status_values;
alter table public.accommodation_agents
  add constraint accommodation_agents_status_values check (status in ('active', 'suspended'));

-- Suspended agents fail every agent action, including the ones in an already-open session.
create or replace function public.require_verified_agent()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_verified boolean;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Please sign in.' using errcode = '42501';
  end if;

  select a.id, (u.email_confirmed_at is not null), a.status
    into v_id, v_verified, v_status
  from public.accommodation_agents a
  join auth.users u on u.id = a.user_id
  where a.user_id = auth.uid();

  if v_id is null then
    raise exception 'This is not an agent account.' using errcode = '42501';
  end if;
  if not v_verified then
    raise exception 'Verify your email address to use the Agent Portal.' using errcode = '42501';
  end if;
  if v_status = 'suspended' then
    raise exception 'Your agent account has been suspended. Contact the admin.' using errcode = '42501';
  end if;
  return v_id;
end;
$$;

-- Used at sign-in: returns 'active', 'suspended' or 'none' for the signed-in user.
create or replace function public.agent_account_status()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select a.status from public.accommodation_agents a where a.user_id = auth.uid()), 'none');
$$;

-- ---------------------------------------------------------------- public listing functions hide suspended agents
-- Listings without an agent (added by admin) stay visible.
create or replace function public.public_list_accommodation()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id, 'title', l.title, 'area', l.area, 'annual_price_naira', l.annual_price_naira,
    'max_capacity', l.max_capacity, 'short_description', coalesce(l.short_description, l.travel_note, ''),
    'facilities', to_jsonb(l.features), 'image_keys', to_jsonb(l.image_keys),
    'cover_image_url', l.cover_image_url, 'created_at', l.created_at
  ) order by l.created_at desc), '[]'::jsonb)
  from public.accommodation_listings l
  where l.status = 'published'
    and (l.agent_id is null or exists (
      select 1 from public.accommodation_agents a where a.id = l.agent_id and a.status = 'active'));
$$;

create or replace function public.public_get_listing(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', l.id, 'title', l.title, 'area', l.area, 'address', l.address,
    'annual_price_naira', l.annual_price_naira, 'max_capacity', l.max_capacity,
    'short_description', coalesce(l.short_description, l.travel_note, ''),
    'description', coalesce(l.description, ''),
    'facilities', to_jsonb(l.features), 'image_keys', to_jsonb(l.image_keys),
    'video_key', l.video_key, 'cover_image_url', l.cover_image_url, 'created_at', l.created_at,
    'agent', case when a.id is null then null else jsonb_build_object(
      'name', a.name, 'agency_name', a.agency_name, 'phone', a.phone) end
  )
  from public.accommodation_listings l
  left join public.accommodation_agents a on a.id = l.agent_id
  where l.id = p_id and l.status = 'published'
    and (l.agent_id is null or a.status = 'active');
$$;

create or replace function public.public_visible_media_keys(p_keys text[])
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(distinct k), '{}')
  from public.accommodation_listings l
  left join public.accommodation_agents a on a.id = l.agent_id
  cross join lateral unnest(l.image_keys || coalesce(array[l.video_key], '{}')) as k
  where l.status = 'published'
    and (l.agent_id is null or a.status = 'active')
    and k = any (p_keys);
$$;

-- ---------------------------------------------------------------- admin agent directory
create or replace function public.admin_list_agents(p_search text default null, p_limit int default 100, p_offset int default 0)
returns table (
  id uuid, name text, agency_name text, email text, phone text, status text,
  listing_count bigint, published_count bigint, created_at timestamptz, suspended_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select a.id, a.name, a.agency_name, coalesce(u.email, a.email)::text, a.phone, a.status,
         (select count(*) from public.accommodation_listings l where l.agent_id = a.id and l.status <> 'removed'),
         (select count(*) from public.accommodation_listings l where l.agent_id = a.id and l.status = 'published'),
         a.created_at, a.suspended_at
  from public.accommodation_agents a
  left join auth.users u on u.id = a.user_id
  where p_search is null or p_search = ''
     or a.name ilike '%' || p_search || '%'
     or coalesce(a.agency_name, '') ilike '%' || p_search || '%'
     or coalesce(u.email, a.email, '') ilike '%' || p_search || '%'
  order by a.created_at desc
  limit greatest(p_limit, 1) offset greatest(p_offset, 0);
end;
$$;

create or replace function public.admin_set_agent_status(p_agent_id uuid, p_status text)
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

  update public.accommodation_agents
  set status = p_status,
      suspended_at = case when p_status = 'suspended' then now() else null end,
      updated_at = now()
  where id = p_agent_id
  returning name into v_name;

  if not found then
    raise exception 'Agent not found.' using errcode = 'P0002';
  end if;

  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values (case when p_status = 'suspended' then 'agent_suspended' else 'agent_reactivated' end,
          v_name, auth.uid());
end;
$$;

revoke all on function public.agent_account_status(), public.admin_list_agents(text, int, int),
  public.admin_set_agent_status(uuid, text), public.public_list_accommodation(),
  public.public_get_listing(uuid), public.public_visible_media_keys(text[]) from public, anon;
grant execute on function public.agent_account_status(), public.admin_list_agents(text, int, int),
  public.admin_set_agent_status(uuid, text) to authenticated;
grant execute on function public.public_list_accommodation(), public.public_get_listing(uuid),
  public.public_visible_media_keys(text[]) to anon, authenticated;

-- ---------------------------------------------------------------- push subscriptions (students only)
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- A student can add and remove only their own device subscriptions. Nobody else can read them.
create policy "Students manage their own push subscriptions"
  on public.push_subscriptions for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, delete on public.push_subscriptions to authenticated;

-- ---------------------------------------------------------------- pinned updates (admin only)
alter table public.updates
  add column if not exists is_pinned boolean not null default false,
  add column if not exists pinned_at timestamptz;

-- Only admin_set_update_pinned may change the pin. HODs and reps cannot pin their own posts.
create or replace function public.updates_protect_pin()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    new.is_pinned := false;
    new.pinned_at := null;
  elsif (new.is_pinned is distinct from old.is_pinned or new.pinned_at is distinct from old.pinned_at)
        and coalesce(current_setting('fustechhub.pin_change', true), '') <> 'on' then
    new.is_pinned := old.is_pinned;
    new.pinned_at := old.pinned_at;
  end if;
  return new;
end;
$$;

drop trigger if exists updates_protect_pin on public.updates;
create trigger updates_protect_pin
  before insert or update on public.updates
  for each row execute function public.updates_protect_pin();

create or replace function public.admin_set_update_pinned(p_update_id uuid, p_pinned boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_pinned and (select count(*) from public.updates where is_pinned and id <> p_update_id) >= 3 then
    raise exception 'You can pin up to 3 updates. Unpin one first.' using errcode = '22023';
  end if;

  perform set_config('fustechhub.pin_change', 'on', true);
  update public.updates
  set is_pinned = p_pinned, pinned_at = case when p_pinned then now() else null end
  where id = p_update_id
  returning title into v_title;

  if not found then
    raise exception 'Update not found.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_set_update_pinned(uuid, boolean) from public, anon;
grant execute on function public.admin_set_update_pinned(uuid, boolean) to authenticated;
