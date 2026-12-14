// supabase/functions/notify-update/index.ts (NEW)
// Sends a device notification to every opted-in active student when an update is published.
// The caller must be the publisher of the update.
// Secrets needed: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (e.g. mailto:you@example.com).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { corsHeaders } from '../_shared/cors.ts';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Please sign in.' }, 401);

  let body: { updateId?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  if (typeof body.updateId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.updateId)) {
    return json({ error: 'Invalid request.' }, 400);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT');
  if (!publicKey || !privateKey || !subject) {
    return json({ error: 'Notifications are not configured.' }, 500);
  }

  // 1. Confirm the caller is signed in and is the publisher of this update.
  const { data: userData } = await createClient(url, anonKey).auth.getUser(token);
  const callerId = userData?.user?.id;
  if (!callerId) return json({ error: 'Please sign in.' }, 401);

  const admin = createClient(url, serviceKey);
  const { data: update } = await admin
    .from('updates').select('id, title, body, publisher_id').eq('id', body.updateId).maybeSingle();
  if (!update || update.publisher_id !== callerId) return json({ error: 'Update not found.' }, 404);

  // 2. Active students who opted in. Suspended students and agents receive nothing.
  const { data: subs, error } = await admin
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth, profiles!inner(status)')
    .eq('profiles.status', 'active');
  if (error) return json({ error: 'Could not load subscribers.' }, 500);

  webpush.setVapidDetails(subject, publicKey, privateKey);
  const payload = JSON.stringify({
    title: update.title,
    body: (update.body ?? '').slice(0, 140),
    url: `/updates?open=${update.id}`,
  });

  let sent = 0;
  const expired: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 60 * 60 * 24 },
        );
        sent += 1;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        // 404 and 410 mean the device has unsubscribed. Remove those rows.
        if (code === 404 || code === 410) expired.push(s.endpoint);
      }
    }),
  );

  if (expired.length > 0) {
    await admin.from('push_subscriptions').delete().in('endpoint', expired);
  }
  return json({ sent, removed: expired.length });
});
