import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { createPresignedUploadUrl } from '../_shared/storage.ts';

const ALLOWED_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const VIDEO_TYPES = new Map<string, string>([
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
]);

const PURPOSE_FOLDERS = new Map<string, string>([
  ['avatar', 'avatars'],
  ['update-cover', 'updates'],
  ['listing-image', 'accommodation'],
  ['listing-video', 'accommodation'],
]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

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

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) {
    return json({ error: 'Please sign in to upload media.' }, 401);
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);

  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return json({ error: 'Please sign in to upload media.' }, 401);
  }

  let body: { purpose?: string; contentType?: string; fileSize?: number };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const folder = PURPOSE_FOLDERS.get(body.purpose ?? '');
  if (!folder) {
    return json({ error: 'Unsupported upload type.' }, 400);
  }

  const isVideo = body.purpose === 'listing-video';
  const extension = (isVideo ? VIDEO_TYPES : ALLOWED_TYPES).get(body.contentType ?? '');
  if (!extension) {
    return json({ error: isVideo ? 'Use an MP4, WebM or MOV video.' : 'Use a JPG, PNG or WebP image.' }, 400);
  }

  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (typeof body.fileSize !== 'number' || body.fileSize <= 0 || body.fileSize > maxBytes) {
    return json({ error: isVideo ? 'The video must be 25 MB or smaller.' : 'File must be 5 MB or smaller.' }, 400);
  }

  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  // Property photos and videos are for agents whose email is verified. The database decides.
  if (body.purpose === 'listing-image' || body.purpose === 'listing-video') {
    const { data: verifiedAgent } = await userClient.rpc('is_verified_agent');
    if (verifiedAgent !== true) {
      return json({ error: 'Verify your email in the Agent Portal before uploading property media.' }, 403);
    }
  } else {
    // Profile photos and update covers are for students. Agents have no student access.
    const { data: isAgent } = await userClient.rpc('is_agent');
    if (isAgent === true) {
      return json({ error: 'This upload is not available for agent accounts.' }, 403);
    }
  }

  // Suspended students cannot upload anything.
  const { data: status } = await userClient.rpc('get_my_account_status');
  if (status === 'suspended') {
    return json({ error: 'Your account is suspended.' }, 403);
  }

  // Cover images are only for admins and active HODs. The database decides.
  if (body.purpose === 'update-cover') {
    const { data: allowed } = await userClient.rpc('can_publish_updates');
    if (allowed !== true) {
      return json({ error: 'You cannot upload update covers.' }, 403);
    }
  }

  // The key is returned, not a URL. The bucket is private.
  const key = `${folder}/${user.id}/${crypto.randomUUID()}.${extension}`;
  const uploadUrl = await createPresignedUploadUrl(key);

  return json({ uploadUrl, key });
});