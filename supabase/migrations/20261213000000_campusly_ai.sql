-- 20261213000000_campusly_ai.sql
-- Campusly AI knowledge base (retrieval-augmented generation).
--
-- Everything here is private to the backend:
--   * No table is readable or writable by anon or signed-in users.
--   * The Edge Functions use the service role, after checking who is calling.
--   * Students never get a direct line to this data. They talk to campusly-chat.
--
-- Embeddings come from nvidia/nemotron-3.5-embed-8b. The model returns 4096 numbers by default.
-- The API can shorten the vector (documented "dimensions" option, re-normalised by NVIDIA).
-- We use 1024 so the vector can be indexed with HNSW (pgvector's index limit is 2000 for "vector").
-- The value lives in ONE place in the code (EMBED_DIMENSIONS in _shared/campusly/config.ts).
-- If you change it, change vector(1024) below and re-ingest.

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------- sources
create table public.kb_sources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  -- official_website: a public website of FUSTECH. external: another trusted public site.
  -- fustechhub: content copied from our own database (updates, accommodation).
  kind text not null check (kind in ('official_website', 'external', 'fustechhub')),
  trust text not null check (trust in ('official', 'external', 'platform')),
  base_url text check (base_url is null or base_url ~* '^https?://[^\s]+$'),
  enabled boolean not null default true,
  max_pages integer not null default 40 check (max_pages between 1 and 500),
  last_run_at timestamptz,
  last_status text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- documents
create table public.kb_documents (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.kb_sources (id) on delete cascade,
  -- Websites: the full address. FUSTECHHub content: the in-app path, e.g. /updates?open=<id>.
  url text not null,
  external_id text,
  title text not null,
  category text,
  published_at timestamptz,
  retrieved_at timestamptz not null default now(),
  content_updated_at timestamptz not null default now(),
  content_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  error text,
  metadata jsonb not null default '{}'::jsonb,
  unique (source_id, url)
);

create index kb_documents_source_idx on public.kb_documents (source_id, status);

-- ---------------------------------------------------------------- chunks
create table public.kb_chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.kb_documents (id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding extensions.vector(1024) not null,
  fts tsvector generated always as (to_tsvector('english', content)) stored,
  unique (document_id, chunk_index)
);

create index kb_chunks_embedding_idx on public.kb_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index kb_chunks_fts_idx on public.kb_chunks using gin (fts);

-- ---------------------------------------------------------------- ingestion log
create table public.kb_ingest_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.kb_sources (id) on delete cascade,
  trigger text not null default 'manual' check (trigger in ('manual', 'schedule')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'partial', 'failed')),
  pages_seen integer not null default 0,
  pages_updated integer not null default 0,
  pages_failed integer not null default 0,
  message text
);

create index kb_ingest_runs_source_idx on public.kb_ingest_runs (source_id, started_at desc);

-- ---------------------------------------------------------------- rate limiting (counts only, no content)
create table public.campusly_rate_limits (
  user_id uuid not null,
  bucket text not null check (bucket in ('minute', 'day')),
  window_start timestamptz not null,
  request_count integer not null default 0,
  primary key (user_id, bucket)
);

-- ---------------------------------------------------------------- lock everything down
alter table public.kb_sources enable row level security;
alter table public.kb_documents enable row level security;
alter table public.kb_chunks enable row level security;
alter table public.kb_ingest_runs enable row level security;
alter table public.campusly_rate_limits enable row level security;

revoke all on public.kb_sources, public.kb_documents, public.kb_chunks,
              public.kb_ingest_runs, public.campusly_rate_limits
  from public, anon, authenticated;

-- ---------------------------------------------------------------- starting sources
-- Configuration, not secrets. The website address is the domain used by the university's
-- admissions email. Change it from the admin page if the official website is different.
insert into public.kb_sources (slug, name, kind, trust, base_url, max_pages) values
  ('fustech-website', 'Official FUSTECH website', 'official_website', 'official', 'https://fustech.edu.ng', 40),
  ('fustechhub-updates', 'FUSTECHHub Updates', 'fustechhub', 'platform', null, 500),
  ('fustechhub-accommodation', 'FUSTECHHub Accommodation', 'fustechhub', 'platform', null, 500);

-- ---------------------------------------------------------------- search functions (backend only)
create or replace function public.kb_match_chunks(
  p_embedding extensions.vector(1024),
  p_count integer default 20,
  p_min_similarity double precision default 0.2
)
returns table (
  chunk_id bigint, document_id uuid, content text, title text, url text,
  source_name text, source_kind text, trust text, category text,
  published_at timestamptz, retrieved_at timestamptz, similarity double precision
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select c.id, d.id, c.content, d.title, d.url, s.name, s.kind, s.trust, d.category,
         d.published_at, d.retrieved_at,
         1 - (c.embedding <=> p_embedding) as similarity
  from public.kb_chunks c
  join public.kb_documents d on d.id = c.document_id
  join public.kb_sources s on s.id = d.source_id
  where d.status = 'ready' and s.enabled
    and 1 - (c.embedding <=> p_embedding) >= p_min_similarity
  order by c.embedding <=> p_embedding
  limit least(greatest(p_count, 1), 50);
$$;

create or replace function public.kb_keyword_chunks(p_query text, p_count integer default 10)
returns table (
  chunk_id bigint, document_id uuid, content text, title text, url text,
  source_name text, source_kind text, trust text, category text,
  published_at timestamptz, retrieved_at timestamptz, similarity double precision
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select c.id, d.id, c.content, d.title, d.url, s.name, s.kind, s.trust, d.category,
         d.published_at, d.retrieved_at,
         ts_rank_cd(c.fts, websearch_to_tsquery('english', p_query))::double precision as similarity
  from public.kb_chunks c
  join public.kb_documents d on d.id = c.document_id
  join public.kb_sources s on s.id = d.source_id
  where d.status = 'ready' and s.enabled
    and c.fts @@ websearch_to_tsquery('english', p_query)
  order by similarity desc
  limit least(greatest(p_count, 1), 30);
$$;

-- Replaces all chunks of one document in a single transaction.
create or replace function public.kb_replace_chunks(p_document_id uuid, p_chunks jsonb)
returns integer
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_count integer := 0;
begin
  delete from public.kb_chunks where document_id = p_document_id;

  insert into public.kb_chunks (document_id, chunk_index, content, embedding)
  select p_document_id,
         (e ->> 'index')::integer,
         e ->> 'content',
         (e ->> 'embedding')::extensions.vector(1024)
  from jsonb_array_elements(p_chunks) as e;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Fixed-window limits per student. Returns false when the student is over a limit.
create or replace function public.campusly_rate_check(
  p_user uuid,
  p_per_minute integer default 12,
  p_per_day integer default 200
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_min integer;
  v_day integer;
begin
  insert into public.campusly_rate_limits as r (user_id, bucket, window_start, request_count)
  values (p_user, 'minute', date_trunc('minute', now()), 1)
  on conflict (user_id, bucket) do update
    set window_start = case when r.window_start < date_trunc('minute', now()) then date_trunc('minute', now()) else r.window_start end,
        request_count = case when r.window_start < date_trunc('minute', now()) then 1 else r.request_count + 1 end
  returning request_count into v_min;

  insert into public.campusly_rate_limits as r (user_id, bucket, window_start, request_count)
  values (p_user, 'day', date_trunc('day', now()), 1)
  on conflict (user_id, bucket) do update
    set window_start = case when r.window_start < date_trunc('day', now()) then date_trunc('day', now()) else r.window_start end,
        request_count = case when r.window_start < date_trunc('day', now()) then 1 else r.request_count + 1 end
  returning request_count into v_day;

  return v_min <= p_per_minute and v_day <= p_per_day;
end;
$$;

-- Small summary for the admin page (called by the campusly-ingest function after it checks the admin).
create or replace function public.kb_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'slug', s.slug, 'name', s.name, 'kind', s.kind, 'trust', s.trust,
    'base_url', s.base_url, 'enabled', s.enabled, 'max_pages', s.max_pages,
    'last_run_at', s.last_run_at, 'last_status', s.last_status, 'last_error', s.last_error,
    'documents', (select count(*) from public.kb_documents d where d.source_id = s.id),
    'ready', (select count(*) from public.kb_documents d where d.source_id = s.id and d.status = 'ready'),
    'failed', (select count(*) from public.kb_documents d where d.source_id = s.id and d.status = 'failed'),
    'chunks', (select count(*) from public.kb_chunks c join public.kb_documents d on d.id = c.document_id where d.source_id = s.id)
  ) order by s.created_at), '[]'::jsonb)
  from public.kb_sources s;
$$;

revoke all on function
  public.kb_match_chunks(extensions.vector, integer, double precision),
  public.kb_keyword_chunks(text, integer),
  public.kb_replace_chunks(uuid, jsonb),
  public.campusly_rate_check(uuid, integer, integer),
  public.kb_stats()
  from public, anon, authenticated;

grant execute on function
  public.kb_match_chunks(extensions.vector, integer, double precision),
  public.kb_keyword_chunks(text, integer),
  public.kb_replace_chunks(uuid, jsonb),
  public.campusly_rate_check(uuid, integer, integer),
  public.kb_stats()
  to service_role;
