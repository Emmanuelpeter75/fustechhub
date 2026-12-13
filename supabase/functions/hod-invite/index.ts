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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Please sign in.' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // 1. The caller must be an admin who has entered the Admin Key in this session.
  const asCaller = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: user } = await asCaller.auth.getUser(token);
  const { data: isAdmin } = await asCaller.rpc('is_admin');
  if (!user?.user || isAdmin !== true) return json({ error: 'Admin access required.' }, 403);

  let body: { studentId?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  if (typeof body.studentId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.studentId)) {
    return json({ error: 'Invalid student.' }, 400);
  }

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('EMAIL_FROM');
  const baseUrl = (Deno.env.get('APP_BASE_URL') ?? '').replace(/\/+$/, '');
  if (!resendKey || !from || !baseUrl) {
    return json({ error: 'Email is not configured. Set RESEND_API_KEY, EMAIL_FROM and APP_BASE_URL.' }, 500);
  }

  // 2. Create the invitation with the service role (the SQL function is not callable by users).
  const admin = createClient(url, serviceKey);
  const { data, error } = await admin.rpc('create_hod_invitation', {
    p_student_id: body.studentId,
    p_admin_id: user.user.id,
  });
  if (error) return json({ error: error.message }, 400);

  const invite = Array.isArray(data) ? data[0] : data;
  if (!invite?.student_email) return json({ error: 'The student has no registered email.' }, 400);

  // 3. Email the single-use link. The token is never stored in plain text.
  const link = `${baseUrl}/hod/accept?token=${invite.token}`;
  const name = escapeHtml(invite.student_name ?? 'Student');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [invite.student_email],
      subject: 'You have been invited to be a FUSTECHHub HOD',
      html: `<p>Hello ${name},</p>
<p>You have been invited to become a Head of Department (HOD) on FUSTECHHub, where you can publish departmental updates.</p>
<p><a href="${link}">Accept the invitation</a></p>
<p>Sign in with your own FUSTECHHub account to accept. The link works once and expires in 7 days.</p>
<p>If you were not expecting this, you can ignore this email.</p>`,
      text: `Hello ${invite.student_name ?? 'Student'},\n\nYou have been invited to be a FUSTECHHub HOD.\nAccept here (sign in with your own account): ${link}\nThe link works once and expires in 7 days.`,
    }),
  });

  if (!response.ok) {
    await admin.rpc('cancel_hod_invitation', { p_student_id: body.studentId });
    return json({ error: 'The invitation email could not be sent. Check the email configuration and try again.' }, 502);
  }

  return json({ ok: true, expiresAt: invite.expires_at });
});
