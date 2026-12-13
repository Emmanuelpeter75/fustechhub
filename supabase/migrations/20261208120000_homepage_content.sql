-- Homepage content: student profiles, accommodation listings and campus places.
-- Row Level Security lets anyone read only the rows the homepage shows publicly.
-- The apps cannot write these tables yet; the admin and profile tasks will add that.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  avatar_url text,
  level text,
  department text,
  bio text,
  is_discoverable boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.accommodation_listings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  property_type text not null,
  area text not null,
  travel_note text,
  annual_price_naira integer not null check (annual_price_naira >= 0),
  cover_image_url text,
  features text[] not null default '{}',
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.campus_places (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  walk_time_note text,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.accommodation_listings enable row level security;
alter table public.campus_places enable row level security;

create policy "Discoverable profiles are public"
  on public.profiles for select
  using (is_discoverable = true);

create policy "Published listings are public"
  on public.accommodation_listings for select
  using (is_published = true);

create policy "Featured campus places are public"
  on public.campus_places for select
  using (is_featured = true);