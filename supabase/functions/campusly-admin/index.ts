import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { loadSettings, validateSettings } from '../_shared/campusly/settings.ts';

// Admin-only: Campusly settings and usage statistics. Students and agents get 403.
// Actions: overview { days } | save { enabled, maintenance_message, daily_limit, max_upload_mb }

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Please sign in.' }, 401);
  const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } });
  const { data: user } = await asCaller.auth.getUser();
  if (!user.user) return json({ error: 'Please sign in.' }, 401);
  const { data: isAdmin } = await asCaller.rpc('is_admin');
  if (isAdmin !== true) return json({ error: 'Only administrators can do this.' }, 403);

  const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let input: { action?: string; days?: number } & Record<string, unknown> = {};
  try {
    input = await req.json();
  } catch {
    /* default to overview */
  }

  try {
    if (input.action === 'save') {
      const checked = validateSettings(input);
      if (!checked.ok) return json({ error: checked.error }, 400);
      const { error } = await service.from('campusly_settings').upsert({ id: true, ...checked.value, updated_at: new Date().toISOString(), updated_by: user.user.id });
      if (error) throw new Error(error.message);
      return json({ settings: checked.value });
    }

    const days = [1, 7, 30, 90, 365].includes(Number(input.days)) ? Number(input.days) : 30;
    const { data: usage, error } = await service.rpc('campusly_usage_stats', { p_days: days });
    if (error) throw new Error(error.message);
    return json({ settings: await loadSettings(service), usage });
  } catch (error) {
    console.error('campusly-admin failed:', (error as Error).message);
    return json({ error: 'The request could not be completed.' }, 500);
  }
});
