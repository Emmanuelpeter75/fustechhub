// supabase/functions/notify-update/index.ts (UPDATED)
// Sends a device notification to every opted-in active student when an update is published.
// The caller must be the publisher of the update.
// Secrets needed: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (e.g. mailto:you@example.com).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { PushError, sendWebPush } from '../_shared/webpush.ts';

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
    return json({ error: 'Notifications are not configured on the server.' }, 500);
  }

  // 1. Confirm the caller is signed in and is the publisher of this update.
  const { data: userData } = await createClient(url, anonKey).auth.getUser(token);
  const callerId = userData?.user?.id;
  if (!callerId) return json({ error: 'Please sign in.' }, 401);

  // Read the update with the caller's own session, so no special server permission is needed for this step.
  const userDb = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: update, error: updateError } = await userDb
    .from('updates').select('id, title, body, publisher_id').eq('id', body.updateId).maybeSingle();
  if (updateError) {
    console.error('notify-update: could not read update', updateError.code, updateError.message);
    return json({ error: 'Could not read the update.' }, 500);
  }
  if (!update) return json({ error: 'Update not found.' }, 404);
  if (update.publisher_id !== callerId) return json({ error: 'Only the person who published this update can send its notification.' }, 403);

  // Subscribers belong to other people, so this step needs the server key.
  const admin = createClient(url, serviceKey);

  // 2. Active students who opted in. Suspended students and agents receive nothing.
  const { data: subs, error } = await admin
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth, profiles!inner(status)')
    .eq('profiles.status', 'active');
  if (error) {
    console.error('notify-update: could not load subscribers', error.code, error.message);
    return json({ error: 'Could not load the notification subscribers.' }, 500);
  }

  const vapid = { subject, publicKey, privateKey };
  const payload = JSON.stringify({
    title: update.title,
    body: (update.body ?? '').slice(0, 140),
    url: `/updates?open=${update.id}`,
  });

  let sent = 0;
  let failed = 0;
  const expired: string[] = [];
  const errors = new Set<string>();
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await sendWebPush({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload, vapid);
        sent += 1;
      } catch (err) {
        failed += 1;
        const code = err instanceof PushError ? err.statusCode : 0;
        // 404 and 410 mean the device has unsubscribed. Remove those rows.
        if (code === 404 || code === 410) expired.push(s.endpoint);
        else errors.add(err instanceof PushError ? `Push service returned ${code}.` : 'Could not encrypt or send to a device.');
      }
    }),
  );

  if (expired.length > 0) {
    await admin.from('push_subscriptions').delete().in('endpoint', expired);
  }
  return json({
    sent,
    failed,
    removed: expired.length,
    total: (subs ?? []).length,
    errors: [...errors].slice(0, 3),
  });
});
