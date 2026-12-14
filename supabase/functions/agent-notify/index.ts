// supabase/functions/agent-notify/index.ts (NEW)
// Emails the admin when an agent submits, edits or deletes a listing.
// The caller must be a verified, active agent, and the listing must belong to that agent.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const ACTIONS: Record<string, { subject: string; verb: string }> = {
  submitted: { subject: 'New listing submitted for approval', verb: 'submitted a new listing' },
  edited: { subject: 'Listing edit submitted for approval', verb: 'edited a listing' },
  deleted: { subject: 'Listing deletion requested', verb: 'requested deletion of a listing' },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Please sign in.' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  let body: { action?: string; listingId?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  const config = body.action ? ACTIONS[body.action] : undefined;
  if (!config || typeof body.listingId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.listingId)) {
    return json({ error: 'Invalid request.' }, 400);
  }

  // 1. The caller must be a verified, active agent (the database checks this).
  const asCaller = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { error: agentError } = await asCaller.rpc('require_verified_agent');
  if (agentError) return json({ error: 'Agent access required.' }, 403);

  const admin = createClient(url, serviceKey);

  // 2. The listing must belong to this agent.
  const callerId = (await asCaller.auth.getUser(token)).data.user?.id ?? '';
  const { data: callerAgent } = await admin
    .from('accommodation_agents').select('id, name, agency_name, user_id').eq('user_id', callerId).maybeSingle();
  const { data: listing } = await admin
    .from('accommodation_listings').select('id, title, agent_id').eq('id', body.listingId).maybeSingle();
  if (!callerAgent || !listing || listing.agent_id !== callerAgent.id) {
    return json({ error: 'Listing not found.' }, 404);
  }

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('EMAIL_FROM');
  const baseUrl = (Deno.env.get('APP_BASE_URL') ?? '').replace(/\/+$/, '');
  if (!resendKey || !from || !baseUrl) {
    return json({ error: 'Email is not configured.' }, 500);
  }

  // 3. Every admin account receives the email.
  const { data: adminRows } = await admin.from('admin_users').select('user_id');
  const recipients: string[] = [];
  for (const row of adminRows ?? []) {
    const { data } = await admin.auth.admin.getUserById(row.user_id);
    if (data?.user?.email) recipients.push(data.user.email);
  }
  if (recipients.length === 0) return json({ sent: false, reason: 'No admin email found.' });

  const agentName = escapeHtml(callerAgent.agency_name || callerAgent.name || 'An agent');
  const title = escapeHtml(listing.title ?? 'Untitled listing');
  const link = `${baseUrl}/admin/accommodation`;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: recipients,
      subject: `${config.subject}: ${listing.title ?? ''}`.slice(0, 200),
      html: `<p>${agentName} ${config.verb}: <strong>${title}</strong>.</p>
<p>Review it on the accommodation page. Nothing changes publicly until you approve it.</p>
<p><a href="${link}">Open accommodation approvals</a></p>`,
      text: `${callerAgent.agency_name || callerAgent.name || 'An agent'} ${config.verb}: ${listing.title}.\nReview it here: ${link}`,
    }),
  });

  if (!response.ok) return json({ error: 'The email could not be sent.' }, 502);
  return json({ sent: true });
});
