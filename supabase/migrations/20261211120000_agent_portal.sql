-- 20261211120000_agent_portal.sql
-- Agent Portal: accommodation agents with verified email, listing fields, approval workflow
-- (new listings, edit requests, deletion requests) and public read functions.
--
-- Design notes
--  * Agents are ordinary Supabase Auth users linked through accommodation_agents.user_id.
--    They never get a profiles row, so they are not students.
--  * Nothing here writes to the auth schema. Email verification is read from auth.users.
--  * The base tables stay closed to the API. Everything goes through the functions below.

-- ---------------------------------------------------------------- agents
alter table public.accommodation_agents
  add column if not exists user_id uuid unique references auth.users (id) on delete cascade,
  add column if not exists agency_name text,
  add column if not exists email text,
  add column if not exists updated_at timestamptz not null default now();

-- ---------------------------------------------------------------- listings
alter table public.accommodation_listings
  add column if not exists status text not null default 'pending',
  add column if not exists address text,
  add column if not exists max_capacity smallint,
  add column if not exists short_description text,
  add column if not exists video_key text,
  add column if not exists rejection_note text,
  add column if not exists updated_at timestamptz not null default now();

-- Existing rows: published stays published, everything else is waiting.
update public.accommodation_listings set status = 'published' where is_published = true;

alter table public.accommodation_listings
  add constraint accommodation_listings_status_values
    check (status in ('pending', 'published', 'rejected', 'removed')),
  add constraint accommodation_listings_capacity_range
    check (max_capacity is null or max_capacity between 1 and 5);

-- is_published (used by the public policy and the homepage) always follows status.
create or replace function public.accommodation_sync_published()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' and new.is_published and new.status = 'pending' then
    new.status := 'published';
  end if;
  new.is_published := (new.status = 'published');
  new.updated_at := now();
  return new;
end;
$$;

create trigger accommodation_sync_published
  before insert or update on public.accommodation_listings
  for each row execute function public.accommodation_sync_published();

create index if not exists accommodation_listings_status_idx on public.accommodation_listings (status);

-- ---------------------------------------------------------------- change requests
create table public.listing_change_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.accommodation_listings (id) on delete cascade,
  agent_id uuid not null references public.accommodation_agents (id) on delete cascade,
  kind text not null check (kind in ('edit', 'delete')),
  proposed jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  admin_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- One open request per listing.
create unique index listing_change_requests_one_pending
  on public.listing_change_requests (listing_id) where status = 'pending';
create index listing_change_requests_listing_idx on public.listing_change_requests (listing_id, created_at desc);

alter table public.listing_change_requests enable row level security;
revoke all on public.listing_change_requests from anon, authenticated;

-- ---------------------------------------------------------------- helpers
create or replace function public.is_agent()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.accommodation_agents a where a.user_id = auth.uid());
$$;

create or replace function public.is_verified_agent()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.accommodation_agents a
    join auth.users u on u.id = a.user_id
    where a.user_id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.is_agent(), public.is_verified_agent() from public, anon;
grant execute on function public.is_agent(), public.is_verified_agent() to authenticated;

-- Returns the caller's agent id, or raises. Every agent function starts here, so the
-- email check lives in the database and cannot be skipped by the browser.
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
begin
  if auth.uid() is null then
    raise exception 'Please sign in.' using errcode = '42501';
  end if;

  select a.id, (u.email_confirmed_at is not null)
    into v_id, v_verified
  from public.accommodation_agents a
  join auth.users u on u.id = a.user_id
  where a.user_id = auth.uid();

  if v_id is null then
    raise exception 'This is not an agent account.' using errcode = '42501';
  end if;
  if not v_verified then
    raise exception 'Verify your email address to use the Agent Portal.' using errcode = '42501';
  end if;
  return v_id;
end;
$$;

revoke all on function public.require_verified_agent() from public, anon;
grant execute on function public.require_verified_agent() to authenticated;

-- Agents are not students: they never count as active students.
-- Everything that checks is_active_user() (directory, WhatsApp contact, profile and
-- contact policies) therefore treats an agent as having no student access.
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not public.is_agent()
     and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'suspended');
$$;

-- An agent can never create a student profile, and cannot read student-only updates.
create policy profiles_not_agent_insert on public.profiles
  as restrictive for insert to authenticated with check (not public.is_agent());
create policy updates_not_agent_read on public.updates
  as restrictive for select to authenticated using (not public.is_agent());

-- ---------------------------------------------------------------- agent account
-- Called after the agent has verified their email and signed in. Creates the agent row
-- from the details given at registration. Refuses unverified emails and student accounts.
create or replace function public.ensure_agent_profile()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_meta jsonb;
  v_agent public.accommodation_agents;
begin
  if v_uid is null then
    raise exception 'Please sign in.' using errcode = '42501';
  end if;

  select u.email::text, u.email_confirmed_at, coalesce(u.raw_user_meta_data, '{}'::jsonb)
    into v_email, v_confirmed, v_meta
  from auth.users u where u.id = v_uid;

  if v_confirmed is null then
    raise exception 'Verify your email address to use the Agent Portal.' using errcode = '42501';
  end if;

  select * into v_agent from public.accommodation_agents where user_id = v_uid;

  if not found then
    if exists (select 1 from public.profiles where id = v_uid) or coalesce(v_meta ->> 'account_type', '') <> 'agent' then
      raise exception 'This is not an agent account.' using errcode = '42501';
    end if;

    insert into public.accommodation_agents (user_id, name, agency_name, phone, email)
    values (
      v_uid,
      coalesce(nullif(btrim(v_meta ->> 'full_name'), ''), split_part(v_email, '@', 1)),
      nullif(btrim(coalesce(v_meta ->> 'agency_name', '')), ''),
      nullif(btrim(coalesce(v_meta ->> 'phone', '')), ''),
      v_email
    )
    returning * into v_agent;
  elsif v_agent.email is distinct from v_email then
    update public.accommodation_agents set email = v_email, updated_at = now()
    where id = v_agent.id returning * into v_agent;
  end if;

  return jsonb_build_object(
    'id', v_agent.id, 'name', v_agent.name, 'agency_name', v_agent.agency_name,
    'phone', v_agent.phone, 'email', v_agent.email
  );
end;
$$;

create or replace function public.agent_update_account(p_name text, p_agency text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := public.require_verified_agent();
  v_agent public.accommodation_agents;
begin
  if char_length(btrim(coalesce(p_name, ''))) < 2 then
    raise exception 'Enter your full name.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_phone, ''))) < 7 then
    raise exception 'Enter a valid phone number.' using errcode = '22023';
  end if;

  update public.accommodation_agents
  set name = btrim(p_name),
      agency_name = nullif(btrim(coalesce(p_agency, '')), ''),
      phone = btrim(p_phone),
      updated_at = now()
  where id = v_id
  returning * into v_agent;

  return jsonb_build_object(
    'id', v_agent.id, 'name', v_agent.name, 'agency_name', v_agent.agency_name,
    'phone', v_agent.phone, 'email', v_agent.email
  );
end;
$$;

-- ---------------------------------------------------------------- validation
-- Shared by new submissions and edit requests. Returns the cleaned property as jsonb.
create or replace function public.clean_listing_input(p jsonb, p_user uuid)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  v_allowed text[] := array['Water', 'Electricity', 'Kitchen', 'Bathroom', 'Security', 'Solar Panel', 'Others'];
  v_title text := btrim(coalesce(p ->> 'title', ''));
  v_area text := btrim(coalesce(p ->> 'area', ''));
  v_address text := btrim(coalesce(p ->> 'address', ''));
  v_short text := btrim(coalesce(p ->> 'short_description', ''));
  v_full text := btrim(coalesce(p ->> 'description', ''));
  v_rent numeric;
  v_cap int;
  v_facilities text[];
  v_images text[];
  v_video text := nullif(btrim(coalesce(p ->> 'video_key', '')), '');
  v_prefix text := 'accommodation/' || p_user::text || '/';
  k text;
begin
  if char_length(v_title) < 3 or char_length(v_title) > 120 then
    raise exception 'Enter a property title (3 to 120 characters).' using errcode = '22023';
  end if;
  if v_area = '' or char_length(v_area) > 80 then
    raise exception 'Choose the location or area.' using errcode = '22023';
  end if;
  if char_length(v_address) < 5 or char_length(v_address) > 200 then
    raise exception 'Enter the full property address.' using errcode = '22023';
  end if;
  if char_length(v_short) < 10 or char_length(v_short) > 160 then
    raise exception 'Short description must be 10 to 160 characters.' using errcode = '22023';
  end if;
  if char_length(v_full) < 30 or char_length(v_full) > 3000 then
    raise exception 'Full description must be 30 to 3000 characters.' using errcode = '22023';
  end if;

  begin
    v_rent := (p ->> 'annual_price_naira')::numeric;
  exception when others then
    v_rent := null;
  end;
  if v_rent is null or v_rent < 1000 or v_rent > 100000000 or v_rent <> trunc(v_rent) then
    raise exception 'Enter the annual rent as a whole number in naira.' using errcode = '22023';
  end if;

  begin
    v_cap := (p ->> 'max_capacity')::int;
  exception when others then
    v_cap := null;
  end;
  if v_cap is null or v_cap < 1 or v_cap > 5 then
    raise exception 'Maximum capacity must be between 1 and 5.' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct f order by f), '{}') into v_facilities
  from jsonb_array_elements_text(coalesce(p -> 'facilities', '[]'::jsonb)) as f
  where f = any (v_allowed);

  select coalesce(array_agg(i), '{}') into v_images
  from jsonb_array_elements_text(coalesce(p -> 'image_keys', '[]'::jsonb)) with ordinality as t(i, n);

  if coalesce(array_length(v_images, 1), 0) < 3 or array_length(v_images, 1) > 4 then
    raise exception 'Upload 3 or 4 real photos of the property.' using errcode = '22023';
  end if;
  if (select count(distinct x) from unnest(v_images) x) <> array_length(v_images, 1) then
    raise exception 'The same photo was added twice.' using errcode = '22023';
  end if;

  -- Files must be ones this agent uploaded.
  foreach k in array v_images loop
    if k not like v_prefix || '%' or k like '%..%' then
      raise exception 'A photo is not valid. Please upload it again.' using errcode = '22023';
    end if;
  end loop;
  if v_video is not null and (v_video not like v_prefix || '%' or v_video like '%..%') then
    raise exception 'The video is not valid. Please upload it again.' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'title', v_title, 'area', v_area, 'address', v_address,
    'annual_price_naira', v_rent::bigint, 'max_capacity', v_cap,
    'short_description', v_short, 'description', v_full,
    'facilities', to_jsonb(v_facilities), 'image_keys', to_jsonb(v_images),
    'video_key', to_jsonb(v_video)
  );
end;
$$;

-- ---------------------------------------------------------------- agent: listings
create or replace function public.agent_submit_listing(p_listing jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agent uuid := public.require_verified_agent();
  c jsonb := public.clean_listing_input(p_listing, auth.uid());
  v_id uuid;
begin
  insert into public.accommodation_listings (
    title, property_type, area, address, annual_price_naira, max_capacity, short_description,
    description, features, image_keys, video_key, agent_id, status, is_published
  ) values (
    c ->> 'title', 'Student Lodge', c ->> 'area', c ->> 'address', (c ->> 'annual_price_naira')::int,
    (c ->> 'max_capacity')::smallint, c ->> 'short_description', c ->> 'description',
    array(select jsonb_array_elements_text(c -> 'facilities')),
    array(select jsonb_array_elements_text(c -> 'image_keys')),
    c ->> 'video_key', v_agent, 'pending', false
  ) returning id into v_id;

  return v_id;
end;
$$;

-- Edit: a listing that was never published is changed in place (it is still waiting).
-- A published listing is never touched: the change is stored as a request for the admin.
create or replace function public.agent_request_edit(p_listing_id uuid, p_listing jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agent uuid := public.require_verified_agent();
  c jsonb := public.clean_listing_input(p_listing, auth.uid());
  l public.accommodation_listings;
begin
  select * into l from public.accommodation_listings where id = p_listing_id and agent_id = v_agent for update;
  if not found then
    raise exception 'Listing not found.' using errcode = 'P0002';
  end if;

  if l.status = 'removed' then
    raise exception 'This listing has been removed.' using errcode = '22023';
  end if;
  if exists (select 1 from public.listing_change_requests r where r.listing_id = l.id and r.status = 'pending') then
    raise exception 'This listing already has a request awaiting approval.' using errcode = '22023';
  end if;

  if l.status in ('pending', 'rejected') then
    update public.accommodation_listings set
      title = c ->> 'title', area = c ->> 'area', address = c ->> 'address',
      annual_price_naira = (c ->> 'annual_price_naira')::int,
      max_capacity = (c ->> 'max_capacity')::smallint,
      short_description = c ->> 'short_description', description = c ->> 'description',
      features = array(select jsonb_array_elements_text(c -> 'facilities')),
      image_keys = array(select jsonb_array_elements_text(c -> 'image_keys')),
      video_key = c ->> 'video_key',
      status = 'pending', rejection_note = null
    where id = l.id;
    return 'updated';
  end if;

  insert into public.listing_change_requests (listing_id, agent_id, kind, proposed)
  values (l.id, v_agent, 'edit', c);
  return 'requested';
end;
$$;

-- Deletion is never immediate. The listing stays as it is until an admin approves.
create or replace function public.agent_request_deletion(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agent uuid := public.require_verified_agent();
  l public.accommodation_listings;
begin
  select * into l from public.accommodation_listings where id = p_listing_id and agent_id = v_agent for update;
  if not found then
    raise exception 'Listing not found.' using errcode = 'P0002';
  end if;
  if l.status = 'removed' then
    raise exception 'This listing has already been removed.' using errcode = '22023';
  end if;
  if exists (select 1 from public.listing_change_requests r where r.listing_id = l.id and r.status = 'pending' and r.kind = 'delete') then
    raise exception 'A deletion request is already awaiting approval.' using errcode = '22023';
  end if;

  -- A deletion request replaces an open edit request.
  update public.listing_change_requests
  set status = 'cancelled', reviewed_at = now(), admin_note = 'Replaced by a deletion request.'
  where listing_id = l.id and status = 'pending' and kind = 'edit';

  insert into public.listing_change_requests (listing_id, agent_id, kind) values (l.id, v_agent, 'delete');
end;
$$;

create or replace function public.agent_my_listings()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_agent uuid := public.require_verified_agent();
begin
  return coalesce((
    select jsonb_agg(row order by (row ->> 'created_at') desc)
    from (
      select jsonb_build_object(
        'id', l.id, 'title', l.title, 'area', l.area, 'address', l.address,
        'annual_price_naira', l.annual_price_naira, 'max_capacity', l.max_capacity,
        'short_description', l.short_description, 'description', l.description,
        'facilities', to_jsonb(l.features), 'image_keys', to_jsonb(l.image_keys),
        'video_key', l.video_key, 'created_at', l.created_at, 'status', l.status,
        'rejection_note', l.rejection_note,
        'display_status', case
          when l.status = 'removed' then 'removed'
          when l.status = 'pending' then 'pending'
          when l.status = 'rejected' then 'rejected'
          when pr.kind = 'delete' then 'deletion_pending'
          when pr.kind = 'edit' then 'edit_pending'
          when lr.status = 'rejected' then 'changes_not_approved'
          else 'published'
        end,
        'pending_kind', pr.kind,
        'pending_proposed', pr.proposed,
        'last_rejection_note', case when pr.id is null and lr.status = 'rejected' then lr.admin_note end
      ) as row
      from public.accommodation_listings l
      left join lateral (
        select r.id, r.kind, r.proposed from public.listing_change_requests r
        where r.listing_id = l.id and r.status = 'pending' limit 1
      ) pr on true
      left join lateral (
        select r.status, r.admin_note from public.listing_change_requests r
        where r.listing_id = l.id and r.status in ('approved', 'rejected')
        order by r.reviewed_at desc nulls last, r.created_at desc limit 1
      ) lr on true
      where l.agent_id = v_agent
    ) s
  ), '[]'::jsonb);
end;
$$;

create or replace function public.agent_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_agent uuid := public.require_verified_agent();
begin
  return jsonb_build_object(
    'total', (select count(*) from public.accommodation_listings where agent_id = v_agent and status <> 'removed'),
    'published', (select count(*) from public.accommodation_listings where agent_id = v_agent and status = 'published'),
    'awaiting', (
      select count(*) from public.accommodation_listings l
      where l.agent_id = v_agent
        and (l.status = 'pending'
             or exists (select 1 from public.listing_change_requests r where r.listing_id = l.id and r.status = 'pending'))
    )
  );
end;
$$;

-- ---------------------------------------------------------------- public reads
-- Open to signed-out visitors. Only approved, published listings. Agent email is never returned.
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
  where l.status = 'published';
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
  where l.id = p_id and l.status = 'published';
$$;

-- Used by the media-read-urls function: which of these files belong to a published listing?
create or replace function public.public_visible_media_keys(p_keys text[])
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(distinct k), '{}')
  from public.accommodation_listings l
  cross join lateral unnest(l.image_keys || coalesce(array[l.video_key], '{}')) as k
  where l.status = 'published' and k = any (p_keys);
$$;

-- ---------------------------------------------------------------- admin
drop function if exists public.admin_list_accommodation();

create or replace function public.admin_list_accommodation()
returns table (
  id uuid, title text, area text, address text, property_type text, annual_price_naira bigint,
  description text, short_description text, max_capacity smallint, facilities text[],
  image_keys text[], video_key text, cover_image_url text, is_published boolean, status text,
  rejection_note text, created_at timestamptz, approved_at timestamptz, agent_id uuid,
  agent_name text, agent_agency text, agent_phone text, agent_email text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select l.id, l.title, l.area, l.address, l.property_type, l.annual_price_naira::bigint,
         l.description, l.short_description, l.max_capacity, l.features,
         l.image_keys, l.video_key, l.cover_image_url, l.is_published, l.status,
         l.rejection_note, l.created_at, l.approved_at, l.agent_id,
         g.name, g.agency_name, g.phone, g.email
  from public.accommodation_listings l
  left join public.accommodation_agents g on g.id = l.agent_id
  where l.status <> 'removed'
  order by l.created_at desc;
end;
$$;

create or replace function public.admin_approve_listing(p_listing_id uuid)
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

  update public.accommodation_listings
  set status = 'published', approved_at = now(), approved_by = auth.uid(), rejection_note = null
  where id = p_listing_id and status = 'pending'
  returning title into v_title;

  if not found then
    raise exception 'Pending listing not found.' using errcode = 'P0002';
  end if;

  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values ('listing_approved', v_title, auth.uid());
end;
$$;

create or replace function public.admin_reject_listing(p_listing_id uuid, p_note text)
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
  if char_length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'Tell the agent what to fix.' using errcode = '22023';
  end if;

  update public.accommodation_listings
  set status = 'rejected', rejection_note = btrim(p_note)
  where id = p_listing_id and status = 'pending'
  returning title into v_title;

  if not found then
    raise exception 'Pending listing not found.' using errcode = 'P0002';
  end if;

  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values ('listing_rejected', v_title, auth.uid());
end;
$$;

create or replace function public.admin_list_change_requests()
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

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind, 'created_at', r.created_at, 'proposed', r.proposed,
      'listing', jsonb_build_object(
        'id', l.id, 'title', l.title, 'area', l.area, 'address', l.address,
        'annual_price_naira', l.annual_price_naira, 'max_capacity', l.max_capacity,
        'short_description', l.short_description, 'description', l.description,
        'facilities', to_jsonb(l.features), 'image_keys', to_jsonb(l.image_keys),
        'video_key', l.video_key
      ),
      'agent', jsonb_build_object('id', a.id, 'name', a.name, 'agency_name', a.agency_name,
                                  'phone', a.phone, 'email', a.email)
    ) order by r.created_at)
    from public.listing_change_requests r
    join public.accommodation_listings l on l.id = r.listing_id
    join public.accommodation_agents a on a.id = r.agent_id
    where r.status = 'pending'
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_review_change_request(p_request_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.listing_change_requests;
  v_title text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  select * into r from public.listing_change_requests where id = p_request_id for update;
  if not found or r.status <> 'pending' then
    raise exception 'Request not found or already reviewed.' using errcode = 'P0002';
  end if;

  select title into v_title from public.accommodation_listings where id = r.listing_id;

  if not p_approve then
    if v_note is null then
      raise exception 'Tell the agent why the request was not approved.' using errcode = '22023';
    end if;
    update public.listing_change_requests
    set status = 'rejected', admin_note = v_note, reviewed_by = auth.uid(), reviewed_at = now()
    where id = r.id;
    insert into public.admin_activity_log (kind, subject_name, actor_id)
    values (case r.kind when 'edit' then 'edit_rejected' else 'deletion_rejected' end, v_title, auth.uid());
    return;
  end if;

  if r.kind = 'edit' then
    update public.accommodation_listings set
      title = r.proposed ->> 'title', area = r.proposed ->> 'area', address = r.proposed ->> 'address',
      annual_price_naira = (r.proposed ->> 'annual_price_naira')::int,
      max_capacity = (r.proposed ->> 'max_capacity')::smallint,
      short_description = r.proposed ->> 'short_description',
      description = r.proposed ->> 'description',
      features = array(select jsonb_array_elements_text(r.proposed -> 'facilities')),
      image_keys = array(select jsonb_array_elements_text(r.proposed -> 'image_keys')),
      video_key = r.proposed ->> 'video_key'
    where id = r.listing_id;
  else
    -- The row is kept so the agent can still see the outcome; it just stops being public.
    update public.accommodation_listings set status = 'removed' where id = r.listing_id;
  end if;

  update public.listing_change_requests
  set status = 'approved', admin_note = v_note, reviewed_by = auth.uid(), reviewed_at = now()
  where id = r.id;

  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values (case r.kind when 'edit' then 'edit_approved' else 'deletion_approved' end, v_title, auth.uid());
end;
$$;

-- ---------------------------------------------------------------- grants
revoke all on function
  public.ensure_agent_profile(), public.agent_update_account(text, text, text),
  public.agent_submit_listing(jsonb), public.agent_request_edit(uuid, jsonb),
  public.agent_request_deletion(uuid), public.agent_my_listings(), public.agent_overview(),
  public.clean_listing_input(jsonb, uuid),
  public.admin_list_accommodation(), public.admin_approve_listing(uuid),
  public.admin_reject_listing(uuid, text), public.admin_list_change_requests(),
  public.admin_review_change_request(uuid, boolean, text),
  public.public_list_accommodation(), public.public_get_listing(uuid), public.public_visible_media_keys(text[])
from public, anon, authenticated;

grant execute on function
  public.ensure_agent_profile(), public.agent_update_account(text, text, text),
  public.agent_submit_listing(jsonb), public.agent_request_edit(uuid, jsonb),
  public.agent_request_deletion(uuid), public.agent_my_listings(), public.agent_overview(),
  public.admin_list_accommodation(), public.admin_approve_listing(uuid),
  public.admin_reject_listing(uuid, text), public.admin_list_change_requests(),
  public.admin_review_change_request(uuid, boolean, text)
to authenticated;

-- The public reads work for signed-out visitors too.
grant execute on function
  public.public_list_accommodation(), public.public_get_listing(uuid), public.public_visible_media_keys(text[])
to anon, authenticated;
