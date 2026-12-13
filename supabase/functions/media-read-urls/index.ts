// supabase/functions/media-read-urls/index.ts (replace)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { getAuthenticatedUser } from '../_shared/auth.ts';
import { createPresignedReadUrl } from '../_shared/storage.ts';

const MAX_KEYS = 50;
const AVATAR_PREFIX = 'avatars/';
const UPDATE_PREFIX = 'updates/';
const ACCOMMODATION_PREFIX = 'accommodation/';
const ALLOWED_PREFIXES = [AVATAR_PREFIX, UPDATE_PREFIX, ACCOMMODATION_PREFIX];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  let body: { keys?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const requested = Array.isArray(body.keys)
    ? body.keys
        .filter((key): key is string => typeof key === 'string' && !key.includes('..') && ALLOWED_PREFIXES.some((p) => key.startsWith(p)))
        .slice(0, MAX_KEYS)
    : [];

  if (requested.length === 0) {
    return json({ urls: {} });
  }

  // Owners can always read their own photo, even while Anonymous Mode hides it from the directory.
  // Uploads are stored under avatars/<user-id>/, so this prefix belongs to the caller only.
  const owner = await getAuthenticatedUser(req);
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const authorization = req.headers.get('Authorization') ?? `Bearer ${anonKey}`;
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, anonKey, {
    global: { headers: { Authorization: authorization } },
  });

  // Admins can read any media key (they need to review pending accommodation photos).
  let isAdmin = false;
  if (owner) {
    const { data } = await supabase.rpc('is_admin');
    isAdmin = data === true;
  }

  const visibleKeys: string[] = [];
  if (isAdmin) {
    visibleKeys.push(...requested);
  }

  const remaining = requested.filter((key) => !visibleKeys.includes(key));
  const ownPrefix = owner ? `${AVATAR_PREFIX}${owner.id}/` : null;
  const ownKeys = ownPrefix ? remaining.filter((key) => key.startsWith(ownPrefix)) : [];
  visibleKeys.push(...ownKeys);

  // Update covers are public once the update exists. Row Level Security on `updates` decides.
  const updateKeys = remaining.filter((key) => key.startsWith(UPDATE_PREFIX));
  if (updateKeys.length > 0) {
    const { data } = await supabase.from('updates').select('cover_image_key').in('cover_image_key', updateKeys);
    visibleKeys.push(...(data ?? []).map((r) => r.cover_image_key).filter((k): k is string => Boolean(k)));
  }

  // Accommodation media: an agent can always see what they uploaded (pending listings included).
  // Everyone else, signed in or not, sees only files of published listings.
  const accommodationKeys = remaining.filter((key) => key.startsWith(ACCOMMODATION_PREFIX));
  if (accommodationKeys.length > 0) {
    const ownMedia = owner ? `${ACCOMMODATION_PREFIX}${owner.id}/` : null;
    visibleKeys.push(...(ownMedia ? accommodationKeys.filter((k) => k.startsWith(ownMedia)) : []));

    const { data } = await supabase.rpc('public_visible_media_keys', { p_keys: accommodationKeys });
    if (Array.isArray(data)) visibleKeys.push(...(data as string[]));
  }

  const directoryKeys = remaining.filter((key) => key.startsWith(AVATAR_PREFIX) && !ownKeys.includes(key));

  if (directoryKeys.length > 0) {
    // Query with the caller's token, so the student directory applies their block list.
    const { data, error } = await supabase
      .from('student_directory')
      .select('avatar_url')
      .in('avatar_url', directoryKeys);

    if (error) {
      return json({ error: 'Could not load photos.' }, 500);
    }

    visibleKeys.push(
      ...(data ?? []).map((row) => row.avatar_url).filter((key): key is string => Boolean(key)),
    );
  }

  const urls: Record<string, string> = {};
  await Promise.all(
    [...new Set(visibleKeys)].map(async (key) => {
      urls[key] = await createPresignedReadUrl(key);
    }),
  );

  return json({ urls });
});