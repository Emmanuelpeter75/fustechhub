-- 20261210120000_accommodation_admin.sql
-- Agents and review support for accommodation listings. Pending = is_published = false.

create table public.accommodation_agents (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  phone text,
  created_at timestamptz not null default now()
);

alter table public.accommodation_agents enable row level security;
revoke all on public.accommodation_agents from anon, authenticated;

alter table public.accommodation_listings
  add column if not exists agent_id uuid references public.accommodation_agents (id) on delete set null,
  add column if not exists description text,
  add column if not exists image_keys text[] not null default '{}',
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid;

create index if not exists accommodation_listings_agent_idx on public.accommodation_listings (agent_id);

create or replace function public.admin_list_accommodation()
returns table (
  id uuid, title text, area text, property_type text, annual_price_naira bigint,
  description text, image_keys text[], cover_image_url text, is_published boolean,
  created_at timestamptz, approved_at timestamptz, agent_id uuid, agent_name text, agent_phone text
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
  select l.id, l.title, l.area, l.property_type, l.annual_price_naira::bigint,
         l.description, l.image_keys, l.cover_image_url, l.is_published,
         l.created_at, l.approved_at, l.agent_id, g.name, g.phone
  from public.accommodation_listings l
  left join public.accommodation_agents g on g.id = l.agent_id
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
  set is_published = true, approved_at = now(), approved_by = auth.uid()
  where id = p_listing_id and is_published = false
  returning title into v_title;

  if not found then
    raise exception 'Pending listing not found.' using errcode = 'P0002';
  end if;

  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values ('listing_approved', v_title, auth.uid());
end;
$$;

create or replace function public.admin_delete_listing(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  delete from public.accommodation_listings where id = p_listing_id;
  if not found then
    raise exception 'Listing not found.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_list_accommodation(), public.admin_approve_listing(uuid),
  public.admin_delete_listing(uuid) from public, anon;
grant execute on function public.admin_list_accommodation(), public.admin_approve_listing(uuid),
  public.admin_delete_listing(uuid) to authenticated;
