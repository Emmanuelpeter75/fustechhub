import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { LIMITS } from '../_shared/campusly/config.ts';
import { loadSettings } from '../_shared/campusly/settings.ts';
import { AllProvidersFailed, streamChat, type ChatMessage } from '../_shared/campusly/chat.ts';
import { TrailerFilter, buildSystemPrompt, findUpdateCandidates, isSmallTalk, needsWebSearch, retrievePassages, searchLabel, type Passage } from '../_shared/campusly/rag.ts';
import { liveWebSearch, webPassage } from '../_shared/campusly/web.ts';

// Campusly AI chat. Streams the answer as server-sent events:
//   status  {text}                      progress message
//   delta   {text}                      a piece of the answer
//   meta    {sources, updates, noReliable}
//   error   {code, message}             always a friendly message, never internals
//   done    {}
//
// Privacy: pictures and PDFs are read from the request, forwarded to the AI provider and dropped.
// They are never written to the database or to Backblaze, and request bodies are never logged.

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

interface Attachment {
  mime: string;
  name?: string;
  base64: string;
}

function sse(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

async function usedToday(service: ReturnType<typeof createClient>, userId: string): Promise<number> {
  const { data } = await service.rpc('campusly_used_today', { p_user: userId });
  return typeof data === 'number' ? data : 0;
}

function approxBytes(base64: string): number {
  return Math.floor((base64.length * 3) / 4);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Please sign in to use Campusly AI.' }, 401);
  const userDb = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userError } = await userDb.auth.getUser();
  if (userError || !userData.user) return json({ error: 'Please sign in to use Campusly AI.' }, 401);

  // Only active student accounts (not agents, not suspended accounts).
  const { data: active } = await userDb.rpc('is_active_user');
  if (active !== true) return json({ error: 'Campusly AI is available to active student accounts.' }, 403);

  // ---- validate the request
  let body: { action?: unknown; message?: unknown; history?: unknown; attachment?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'That request could not be read.' }, 400);
  }
  const service = createClient(url, serviceKey);

  // The page asks how many questions are left without using one up.
  const settings = await loadSettings(service);
  if (body.action === 'quota') {
    return json({
      used: Math.min(await usedToday(service, userData.user.id), settings.daily_limit),
      limit: settings.daily_limit,
      enabled: settings.enabled,
      maintenance: settings.enabled ? null : settings.maintenance_message,
      maxUploadMb: settings.max_upload_mb,
    });
  }

  // Switched off by an administrator.
  if (!settings.enabled) return json({ error: settings.maintenance_message, maintenance: true }, 503);

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message || message.length > LIMITS.maxMessageChars) {
    return json({ error: `Please write between 1 and ${LIMITS.maxMessageChars} characters.` }, 400);
  }

  let attachment: Attachment | null = null;
  if (body.attachment) {
    const a = body.attachment as Partial<Attachment>;
    if (typeof a.mime !== 'string' || typeof a.base64 !== 'string' || !a.base64) {
      return json({ error: 'That attachment could not be read.' }, 400);
    }
    const isPdf = a.mime === 'application/pdf';
    if (!isPdf && !IMAGE_MIMES.includes(a.mime)) return json({ error: 'Attach a JPG, PNG, WebP or PDF file.' }, 400);
    const limit = settings.max_upload_mb * 1024 * 1024;
    if (approxBytes(a.base64) > limit) return json({ error: `The file is too large. The limit is ${settings.max_upload_mb} MB.` }, 413);
    attachment = { mime: a.mime, name: typeof a.name === 'string' ? a.name.slice(0, 120) : undefined, base64: a.base64 };
  }

  const history: ChatMessage[] = [];
  if (Array.isArray(body.history)) {
    for (const turn of (body.history as { role?: unknown; text?: unknown }[]).slice(-LIMITS.maxHistoryTurns)) {
      if ((turn.role === 'user' || turn.role === 'assistant') && typeof turn.text === 'string' && turn.text.trim()) {
        history.push({ role: turn.role, text: turn.text.slice(0, LIMITS.maxMessageChars) });
      }
    }
  }

  // ---- rate limit (stores only counts, never message text)
  const { data: allowed } = await service.rpc('campusly_rate_check', {
    p_user: userData.user.id,
    p_per_minute: LIMITS.perMinute,
    p_per_day: settings.daily_limit,
  });
  if (allowed === false) {
    const used = await usedToday(service, userData.user.id);
    if (used > settings.daily_limit) {
      return json({
        error: `You have used all ${settings.daily_limit} questions for today. Campusly AI will be available again tomorrow.`,
        quota: { used: settings.daily_limit, limit: settings.daily_limit },
      }, 429);
    }
    return json({ error: 'You are sending messages quickly. Please wait a moment and try again.' }, 429);
  }
  const quota = { used: Math.min(await usedToday(service, userData.user.id), settings.daily_limit), limit: settings.daily_limit };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(sse(event, data));
      // Which AI service answered, and which failed. Counts only; no text is recorded.
      const tally = new Map<string, { answered: number; failed: number }>();
      const note = (provider: string, outcome: string) => {
        if (outcome.startsWith('skipped_')) return;
        const row = tally.get(provider) ?? { answered: 0, failed: 0 };
        if (outcome === 'answered') row.answered += 1;
        else row.failed += 1;
        tally.set(provider, row);
      };
      try {
        const smallTalk = !attachment && isSmallTalk(message);
        let passages: Passage[] = [];
        let updates: Awaited<ReturnType<typeof findUpdateCandidates>> = [];

        // Greetings are answered straight away. Only real questions trigger a visible search.
        if (!smallTalk) {
          send('status', { text: searchLabel(message, Boolean(attachment)) });
          // Short follow-ups ("and the fees?") are searched together with the previous question.
          const lastUser = [...history].reverse().find((h) => h.role === 'user')?.text ?? '';
          const searchText = message.length < 40 && lastUser ? `${lastUser}\n${message}` : message;
          try {
            // Every source is searched. The wording of the question never chooses a source.
            passages = (await retrievePassages(service, searchText)).passages;
          } catch (error) {
            console.error('campusly retrieval failed:', (error as Error).message);
          }
          updates = await findUpdateCandidates(userDb as never, passages, message).catch(() => []);

          // Trusted web sources, only when the stored knowledge is not enough for this question.
          if (!attachment && settings.live_search && needsWebSearch(message, passages, updates)) {
            send('status', { text: 'Checking trusted web sources…' });
            const web = await liveWebSearch(searchText);
            if (web) passages = [...passages, webPassage(web)];
          }

          // Nothing reliable to answer from: say so instead of letting a model guess.
          if (!attachment && passages.length === 0 && updates.length === 0) {
            send('meta', { sources: [], updates: [], noReliable: true, quota });
            send('done', {});
            controller.close();
            return;
          }
        }

        const chat: ChatMessage[] = [{ role: 'system', text: buildSystemPrompt(passages, updates, Boolean(attachment), smallTalk) }, ...history];
        const current: ChatMessage = { role: 'user', text: message };
        if (attachment?.mime === 'application/pdf') current.pdf = { base64: attachment.base64 };
        else if (attachment) current.images = [{ mime: attachment.mime, base64: attachment.base64 }];
        chat.push(current);
        attachment = null; // drop our reference; nothing is kept

        const filter = new TrailerFilter();
        let answered = false;
        for await (const event of streamChat(chat, { vision: Boolean(current.images), pdf: Boolean(current.pdf) }, {
          // Logs only provider names and outcomes. Never text, files or keys.
          onAttempt: (a) => {
            note(a.provider, a.outcome);
            console.log(`campusly provider=${a.provider} outcome=${a.outcome}${a.ms ? ` ms=${a.ms}` : ''}`);
          },
        })) {
          if (event.type !== 'delta') continue;
          const out = filter.push(event.text);
          if (out) {
            answered = true;
            send('delta', { text: out });
          }
        }
        const { tail, meta } = filter.finish();
        if (tail) send('delta', { text: tail });

        // Only update ids that were really offered to the model are accepted.
        const cards = meta.updates
          .map((id) => updates.find((u) => u.id === id))
          .filter((u): u is NonNullable<typeof u> => Boolean(u))
          .map((u) => ({ id: u.id, title: u.title, summary: u.summary, date: u.event_at ?? u.created_at, link: `/updates?open=${u.id}` }));
        const cited = [...new Set(meta.sources)].filter((n) => n >= 1 && n <= passages.length);
        const seen = new Set<string>();
        const sources = cited
          .map((n) => passages[n - 1])
          .filter((p) => p.url && !p.url.startsWith('knowledge:') && (seen.has(p.url) ? false : (seen.add(p.url), true)))
          .map((p) => ({ title: p.title, url: p.url, trust: p.trust, internal: p.source_kind === 'fustechhub' || p.source_kind === 'manual' }));
        send('meta', { sources, updates: cards, noReliable: !answered, smallTalk, quota });
        send('done', {});
      } catch (error) {
        if (error instanceof AllProvidersFailed) {
          console.error('campusly all providers failed:', error.attempts.map((a) => `${a.provider}:${a.outcome}`).join(', '));
          send('error', { code: 'unavailable', message: 'Campusly AI is having trouble right now. Please try again in a moment.' });
        } else {
          console.error('campusly error:', (error as Error).message);
          send('error', { code: 'failed', message: 'Something went wrong while answering. Please try again.' });
        }
      } finally {
        for (const [provider, row] of tally) {
          await service.rpc('campusly_log_usage', { p_provider: provider, p_answered: row.answered, p_failed: row.failed }).then(() => {}, () => {});
        }
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });

  return new Response(stream, {
    headers: { ...corsHeaders, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' },
  });
});