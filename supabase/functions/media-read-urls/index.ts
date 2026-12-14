// supabase/functions/media-read-urls/index.ts (replace)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { getAuthenticatedUser } from '../_shared/auth.ts';
import { createPresignedReadUrl } from '../_shared/storage.ts';

const MAX_KEYS = 50;
const AVATAR_PREFIX = 'avatars/';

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
        .filter((key): key is string => typeof key === 'string' && key.startsWith(AVATAR_PREFIX))
        .slice(0, MAX_KEYS)
    : [];

  if (requested.length === 0) {
    return json({ urls: {} });
  }

  // Owners can always read their own photo, even while Anonymous Mode hides it from the directory.
  // Uploads are stored under avatars/<user-id>/, so this prefix belongs to the caller only.
  const owner = await getAuthenticatedUser(req);
  const ownPrefix = owner ? `${AVATAR_PREFIX}${owner.id}/` : null;
  const ownKeys = ownPrefix ? requested.filter((key) => key.startsWith(ownPrefix)) : [];
  const directoryKeys = requested.filter((key) => !ownKeys.includes(key));

  const visibleKeys: string[] = [...ownKeys];

  if (directoryKeys.length > 0) {
    // Query with the caller's token, so the student directory applies their block list.
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authorization = req.headers.get('Authorization') ?? `Bearer ${anonKey}`;

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, anonKey, {
      global: { headers: { Authorization: authorization } },
    });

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