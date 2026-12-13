import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { ALL_TARGETS, runAllTests, runTest, type TargetId } from '../_shared/campusly/selftest.ts';

// Admin-only API test environment for Campusly AI. Students and agents get 403.
// Reports contain no key values, no response bodies and no image data.

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Please sign in.' }, 401);
  const asCaller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: user } = await asCaller.auth.getUser();
  if (!user.user) return json({ error: 'Please sign in.' }, 401);
  const { data: isAdmin } = await asCaller.rpc('is_admin');
  if (isAdmin !== true) return json({ error: 'Only administrators can run these tests.' }, 403);

  let target: string | undefined;
  try {
    ({ target } = await req.json());
  } catch {
    /* default to all */
  }
  try {
    if (target && target !== 'all') {
      if (!ALL_TARGETS.includes(target as TargetId)) return json({ error: 'Unknown test.' }, 400);
      return json({ reports: [await runTest(target as TargetId)] });
    }
    return json(await runAllTests());
  } catch (error) {
    console.error('campusly test failed:', (error as Error).message);
    return json({ error: 'The test could not be completed.' }, 500);
  }
});
