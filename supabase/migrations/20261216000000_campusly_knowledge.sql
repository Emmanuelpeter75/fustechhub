-- 20261216000000_campusly_knowledge.sql
-- 1. Admin knowledge base: a "manual" source whose documents the admin types in.
-- 2. Live web search on/off switch.

alter table public.kb_sources drop constraint if exists kb_sources_kind_check;
alter table public.kb_sources add constraint kb_sources_kind_check
  check (kind in ('official_website', 'external', 'fustechhub', 'manual'));

alter table public.kb_sources drop constraint if exists kb_sources_trust_check;
alter table public.kb_sources add constraint kb_sources_trust_check
  check (trust in ('official', 'external', 'platform', 'admin'));

insert into public.kb_sources (slug, name, kind, trust, enabled)
values ('admin-knowledge', 'Admin knowledge', 'manual', 'admin', true)
on conflict (slug) do nothing;

alter table public.campusly_settings
  add column if not exists live_search boolean not null default true;
;