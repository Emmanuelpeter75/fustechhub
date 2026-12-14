-- Campusly AI: admin settings (on/off, maintenance message, daily limit, upload size) and per-model usage counts.
-- Counts only. No question text, no files.

create table if not exists public.campusly_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  maintenance_message text not null default 'Campusly AI is temporarily unavailable while we make improvements. Please check back soon.'
    check (char_length(btrim(maintenance_message)) between 1 and 300),
  daily_limit integer not null default 10 check (daily_limit between 1 and 500),
  max_upload_mb integer not null default 4 check (max_upload_mb between 1 and 10),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

insert into public.campusly_settings (id) values (true) on conflict (id) do nothing;

alter table public.campusly_settings enable row level security;
revoke all on public.campusly_settings from public, anon, authenticated;
grant select, insert, update on public.campusly_settings to service_role;

create table if not exists public.campusly_usage (
  day date not null default current_date,
  provider text not null check (provider in ('groq', 'gemini', 'nvidia')),
  answered integer not null default 0,
  failed integer not null default 0,
  primary key (day, provider)
);

alter table public.campusly_usage enable row level security;
revoke all on public.campusly_usage from public, anon, authenticated;
grant select, insert, update, delete on public.campusly_usage to service_role;

create or replace function public.campusly_log_usage(p_provider text, p_answered integer, p_failed integer)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.campusly_usage as u (day, provider, answered, failed)
  values (current_date, p_provider, greatest(p_answered, 0), greatest(p_failed, 0))
  on conflict (day, provider) do update
    set answered = u.answered + greatest(p_answered, 0),
        failed = u.failed + greatest(p_failed, 0);
$$;

create or replace function public.campusly_usage_stats(p_days integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with t as (
    select provider, sum(answered)::integer as a, sum(failed)::integer as f
    from public.campusly_usage
    where day >= current_date - (greatest(least(p_days, 3650), 1) - 1)
    group by provider
  )
  select jsonb_build_object(
    'days', greatest(least(p_days, 3650), 1),
    'providers', coalesce((select jsonb_agg(jsonb_build_object('provider', provider, 'answered', a, 'failed', f) order by a desc) from t), '[]'::jsonb),
    'today', coalesce((select sum(answered) from public.campusly_usage where day = current_date), 0)
  );
$$;

revoke all on function public.campusly_log_usage(text, integer, integer), public.campusly_usage_stats(integer) from public, anon, authenticated;
grant execute on function public.campusly_log_usage(text, integer, integer), public.campusly_usage_stats(integer) to service_role;
