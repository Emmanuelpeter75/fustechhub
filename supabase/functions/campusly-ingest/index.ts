import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { addWebsitePage, deleteKnowledge, diagnoseWebsite, ingestWebsite, listKnowledge, saveKnowledge, syncFustechhub, type RunSummary, type SourceRow } from '../_shared/campusly/ingest.ts';

// Knowledge-base ingestion. Callable by:
//   * a signed-in administrator (admin page buttons), or
//   * the scheduled job, which sends the secret in the "x-cron-secret" header (CAMPUSLY_CRON_SECRET).
// Actions: status | set_source | run_source | sync_fustechhub | run_all

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { ...corsHeaders, 'Access-Control-Allow-Headers': `${corsHeaders['Access-Control-Allow-Headers']}, x-cron-secret` } });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // ---- who is calling?
  const cronSecret = Deno.env.get('CAMPUSLY_CRON_SECRET');
  const sent = req.headers.get('x-cron-secret');
  let allowed = Boolean(cronSecret && sent && sent === cronSecret);
  if (!allowed) {
    const authHeader = req.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } });
      const { data: isAdmin } = await asCaller.rpc('is_admin');
      allowed = isAdmin === true;
    }
  }
  if (!allowed) return json({ error: 'Not allowed.' }, 403);

  let input: { action?: string; slug?: string; url?: string; base_url?: string; enabled?: boolean; max_pages?: number; id?: string; title?: string; text?: string } = {};
  try {
    input = await req.json();
  } catch {
    /* empty body = status */
  }

  const sources = async (): Promise<SourceRow[]> => {
    const { data, error } = await service.from('kb_sources').select('id,slug,name,kind,trust,base_url,max_pages').eq('enabled', true);
    if (error) throw new Error(error.message);
    return data as SourceRow[];
  };

  const trigger = cronSecret && sent === cronSecret ? 'schedule' : 'manual';
  const record = async (slug: string, summary: RunSummary | null, error: string | null) => {
    const now = new Date().toISOString();
    const { data: row } = await service.from('kb_sources').select('id').eq('slug', slug).single();
    await service.from('kb_sources').update({
      last_run_at: now,
      last_status: error ? 'failed' : summary && summary.failed > 0 ? 'partial' : 'ok',
      last_error: error ? error.slice(0, 300) : null,
    }).eq('slug', slug);
    await service.from('kb_ingest_runs').insert({
      source_id: row?.id,
      trigger,
      finished_at: now,
      status: error ? 'failed' : summary && summary.failed > 0 ? 'partial' : 'ok',
      pages_seen: summary?.discovered ?? 0,
      pages_updated: (summary?.added ?? 0) + (summary?.updated ?? 0),
      pages_failed: summary?.failed ?? 0,
      message: (error ?? summary?.notes.join(' | ') ?? '').slice(0, 500) || null,
    });
  };

  try {
    switch (input.action ?? 'status') {
      case 'status': {
        const { data } = await service.rpc('kb_stats');
        return json({ sources: data });
      }
      case 'diagnose': {
        const { data } = await service.from('kb_sources').select('base_url').eq('slug', input.slug ?? 'fustech-website').maybeSingle();
        if (!data?.base_url) return json({ error: 'Set the website address first.' }, 400);
        return json(await diagnoseWebsite(data.base_url));
      }
      case 'add_page': {
        const all = await sources();
        const source = all.find((s) => s.slug === (input.slug ?? 'fustech-website'));
        if (!source) return json({ error: 'That source is not available.' }, 404);
        if (typeof input.url !== 'string') return json({ error: 'Enter the page address.' }, 400);
        try {
          return json({ added: await addWebsitePage(service, source, input.url.trim()) });
        } catch (error) {
          return json({ error: (error as Error).message.slice(0, 200) }, 400);
        }
      }
      case 'documents': {
        const { data: src } = await service.from('kb_sources').select('id').eq('slug', input.slug ?? 'fustech-website').maybeSingle();
        if (!src) return json({ error: 'That source is not available.' }, 404);
        const { data } = await service.from('kb_documents').select('title,url,status,error,published_at,retrieved_at').eq('source_id', src.id).order('retrieved_at', { ascending: false }).limit(60);
        return json({ documents: data ?? [] });
      }
      case 'list_knowledge':
      case 'save_knowledge':
      case 'delete_knowledge': {
        const { data: manual } = await service.from('kb_sources').select('id,slug,name,kind,trust,base_url,max_pages').eq('slug', 'admin-knowledge').maybeSingle();
        if (!manual) return json({ error: 'The knowledge base is not set up yet. Run the latest database migration first.' }, 400);
        try {
          if (input.action === 'list_knowledge') return json({ entries: await listKnowledge(service, manual as SourceRow) });
          if (input.action === 'delete_knowledge') {
            await deleteKnowledge(service, manual as SourceRow, String(input.id ?? ''));
            return json({ ok: true });
          }
          const saved = await saveKnowledge(service, manual as SourceRow, { id: input.id, title: String(input.title ?? ''), text: String(input.text ?? '') });
          return json({ saved });
        } catch (error) {
          return json({ error: (error as Error).message.slice(0, 200) }, 400);
        }
      }
      case 'set_source': {
        const patch: Record<string, unknown> = {};
        if (typeof input.base_url === 'string') {
          const u = new URL(input.base_url);
          if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('The address must start with https://');
          patch.base_url = u.origin;
        }
        if (typeof input.enabled === 'boolean') patch.enabled = input.enabled;
        if (typeof input.max_pages === 'number') patch.max_pages = Math.min(Math.max(Math.floor(input.max_pages), 1), 500);
        if (!input.slug || Object.keys(patch).length === 0) return json({ error: 'Nothing to change.' }, 400);
        const { error } = await service.from('kb_sources').update(patch).eq('slug', input.slug);
        if (error) throw new Error(error.message);
        return json({ ok: true });
      }
      case 'run_source':
      case 'run_all': {
        const all = await sources();
        const targets = input.action === 'run_all' ? all.filter((s) => s.kind === 'official_website') : all.filter((s) => s.slug === input.slug);
        if (targets.length === 0) return json({ error: 'That source is not available.' }, 404);
        const results: RunSummary[] = [];
        for (const source of targets) {
          if (source.kind !== 'official_website') return json({ error: 'Use sync_fustechhub for platform data.' }, 400);
          try {
            const summary = await ingestWebsite(service, source, (m) => console.log(`ingest ${source.slug}: ${m}`));
            results.push(summary);
            await record(source.slug, summary, null);
          } catch (error) {
            await record(source.slug, null, (error as Error).message);
            results.push({ source: source.slug, discovered: 0, added: 0, updated: 0, unchanged: 0, failed: 1, removed: 0, skippedByRobots: 0, notes: [(error as Error).message] });
          }
        }
        if (input.action === 'run_all') {
          const platform = await syncPlatform(service, all);
          results.push(...platform);
        }
        return json({ results });
      }
      case 'sync_fustechhub': {
        const results = await syncPlatform(service, await sources());
        return json({ results });
      }
      default:
        return json({ error: 'Unknown action.' }, 400);
    }
  } catch (error) {
    console.error('campusly-ingest failed:', (error as Error).message);
    return json({ error: (error as Error).message.slice(0, 200) }, 500);
  }

  async function syncPlatform(db: typeof service, all: SourceRow[]): Promise<RunSummary[]> {
    const updates = all.find((s) => s.slug === 'fustechhub-updates');
    const accommodation = all.find((s) => s.slug === 'fustechhub-accommodation');
    if (!updates || !accommodation) return [];
    const results = await syncFustechhub(db, updates, accommodation);
    for (const r of results) await record(r.source, r, null);
    return results;
  }
});
