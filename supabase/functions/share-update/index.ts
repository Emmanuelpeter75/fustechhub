// supabase/functions/share-update/index.ts (NEW)
// Public. Returns the title, a short description and whether an update has a cover graphic,
// so the share page can show a link preview. Updates are already public to everyone.
import { createClient } from 'npm:@supabase/supabase-js@2';

const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' };

Deno.serve(async (req) => {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('{}', { status: 400, headers });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data } = await db.from('updates').select('title, body, cover_image_key').eq('id', id).maybeSingle();
  if (!data) return new Response('{}', { status: 404, headers });

  const description = String(data.body ?? '')
    .replace(/[*_#>`~\[\]]/g, '')
    .replace(/\(https?:[^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);

  return new Response(JSON.stringify({ title: data.title, description, hasImage: !!data.cover_image_key }), { headers });
});
