-- supabase/migrations/20261217000000_update_views.sql (NEW)
-- Counts how many distinct signed-in users have opened each update.
-- Students see the count on the Updates page. Admins and HODs see it in update management.
-- Clients cannot set view_count directly: a protect trigger resets it unless the counting trigger changed it.

create table if not exists public.update_views (
  update_id uuid not null references public.updates(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (update_id, user_id)
);

-- No policies: clients reach this table only through record_update_view().
alter table public.update_views enable row level security;

alter table public.updates add column if not exists view_count integer not null default 0;

create or replace function public.updates_protect_views()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    new.view_count := 0;
  elsif new.view_count is distinct from old.view_count
        and coalesce(current_setting('fustechhub.view_change', true), '') <> 'on' then
    new.view_count := old.view_count;
  end if;
  return new;
end;
$$;

drop trigger if exists updates_protect_views on public.updates;
create trigger updates_protect_views
  before insert or update on public.updates
  for each row execute function public.updates_protect_views();

create or replace function public.update_views_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('fustechhub.view_change', 'on', true);
  update public.updates set view_count = view_count + 1 where id = new.update_id;
  return new;
end;
$$;

drop trigger if exists update_views_count on public.update_views;
create trigger update_views_count
  after insert on public.update_views
  for each row execute function public.update_views_count();

create or replace function public.record_update_view(p_update_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  total integer;
begin
  if uid is null then
    raise exception 'Please sign in.' using errcode = '28000';
  end if;
  if not public.is_active_user() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.updates where id = p_update_id) then
    raise exception 'Update not found.' using errcode = 'P0002';
  end if;

  -- One count per user per update. Repeat opens do nothing.
  insert into public.update_views (update_id, user_id)
  values (p_update_id, uid)
  on conflict (update_id, user_id) do nothing;

  select view_count into total from public.updates where id = p_update_id;
  return coalesce(total, 0);
end;
$$;

revoke all on function public.record_update_view(uuid) from public, anon;
grant execute on function public.record_update_view(uuid) to authenticated;
