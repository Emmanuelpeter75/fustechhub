-- Campusly AI: (1) let the backend (service_role) use the knowledge-base tables, (2) daily question counter.

grant select, insert, update, delete
  on public.kb_sources, public.kb_documents, public.kb_chunks, public.kb_ingest_runs, public.campusly_rate_limits
  to service_role;

create or replace function public.campusly_used_today(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case when window_start >= date_trunc('day', now()) then request_count else 0 end
    from public.campusly_rate_limits
    where user_id = p_user and bucket = 'day'
  ), 0);
$$;

revoke all on function public.campusly_used_today(uuid) from public, anon, authenticated;
grant execute on function public.campusly_used_today(uuid) to service_role;