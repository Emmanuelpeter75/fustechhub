// supabase/functions/share-image/index.ts (NEW)
// Public. Streams the cover graphic of an update so link previews can show it.
// Only update covers can be fetched this way. Nothing else in the bucket is reachable.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createPresignedReadUrl } from '../_shared/storage.ts';

Deno.serve(async (req) => {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('Not found', { status: 404 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data } = await db.from('updates').select('cover_image_key').eq('id', id).maybeSingle();
  const key = data?.cover_image_key;
  if (!key || !key.startsWith('updates/')) return new Response('Not found', { status: 404 });

  const upstream = await fetch(await createPresignedReadUrl(key));
  if (!upstream.ok || !upstream.body) return new Response('Not found', { status: 404 });

  return new Response(upstream.body, {
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') ?? 'image/jpeg',
      'Cache-Control': 'public, max-age=86400',
    },
  });
});
