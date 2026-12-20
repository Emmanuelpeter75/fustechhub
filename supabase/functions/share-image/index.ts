// supabase/functions/share-image/index.ts
// Public. Streams one image for link previews. Nothing else in the bucket is reachable.
//   ?id=<update id>                    -> the update's cover graphic
//   ?type=listing&id=<listing id>      -> the FIRST photo of a PUBLISHED accommodation listing
// If there is no image, it returns 404 and the worker uses the default preview image instead.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createMediaUrl } from '../_shared/storage.ts';

Deno.serve(async (req) => {
  const params = new URL(req.url).searchParams;
  const type = params.get('type') ?? 'update';
  const id = params.get('id') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('Not found', { status: 404 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let key: string | null = null;
  let prefix = 'updates/';

  if (type === 'listing') {
    // Only published listings. The first photo is the one students see first on the listing page.
    const { data } = await db
      .from('accommodation_listings')
      .select('image_keys')
      .eq('id', id)
      .eq('status', 'published')
      .maybeSingle();
    key = Array.isArray(data?.image_keys) ? data.image_keys[0] ?? null : null;
    prefix = 'accommodation/';
  } else {
    const { data } = await db.from('updates').select('cover_image_key').eq('id', id).maybeSingle();
    key = data?.cover_image_key ?? null;
  }

  if (!key || !key.startsWith(prefix)) return new Response('Not found', { status: 404 });

  // Send the link preview to the media proxy, so the file is served through Cloudflare.
  return Response.redirect(await createMediaUrl(key), 302);
});
