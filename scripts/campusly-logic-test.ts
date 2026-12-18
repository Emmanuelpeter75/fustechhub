// Offline logic tests for Campusly AI. They run against a LOCAL fake server, so they prove the code's
// behaviour (failover, streaming, parsing, filtering) but NOT that the real providers accept our requests.
// Real-provider checks are in the API test:  pnpm campusly:test
//
//   pnpm campusly:logic-test

import http from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';

type Handler = (req: http.IncomingMessage, body: string, res: http.ServerResponse) => void;
const routes: Record<string, Handler> = {};
const seen: string[] = [];

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const key = `${req.method} ${req.url?.split('?')[0]}`;
    seen.push(key);
    const handler = routes[key];
    if (!handler) { res.writeHead(404).end('{}'); return; }
    handler(req, body, res);
  });
});
await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

Object.assign(process.env, {
  GROQ_API_KEY: 'test-groq', GEMINI_API_KEY: 'test-gemini', NVIDIA_API_KEY: 'test-nvidia',
  GROQ_ENDPOINT: `${base}/groq`, GEMINI_ENDPOINT: `${base}/gemini`, NVIDIA_CHAT_ENDPOINT: `${base}/nvidia`,
  NVIDIA_EMBED_ENDPOINT: `${base}/embed`, NVIDIA_RERANK_ENDPOINT: `${base}/rerank`, NVIDIA_PARSE_ENDPOINT: `${base}/parse`,
  EMBED_DIMENSIONS: '8', GROQ_FIRST_TOKEN_TIMEOUT_MS: '300',
});

const chat = await import('../supabase/functions/_shared/campusly/chat.ts');
const nv = await import('../supabase/functions/_shared/campusly/nvidia.ts');
const rag = await import('../supabase/functions/_shared/campusly/rag.ts');
const ing = await import('../supabase/functions/_shared/campusly/ingest.ts');
const cfg = await import('../supabase/functions/_shared/campusly/config.ts');

const sseOpenAi = (parts: string[], extra: object[] = []): Handler => (_q, _b, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  for (const e of extra) res.write(`data: ${JSON.stringify(e)}\n\n`);
  for (const p of parts) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`);
  res.end('data: [DONE]\n\n');
};
const sseGemini = (parts: string[]): Handler => (_q, _b, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  for (const p of parts) res.write(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: p }] } }] })}\n\n`);
  res.end();
};
const status = (code: number): Handler => (_q, _b, res) => { res.writeHead(code, { 'Content-Type': 'application/json' }).end('{"error":{"message":"nope"}}'); };

const GROQ = 'POST /groq/chat/completions';
const GEM = 'POST /gemini/models/gemini-3.5-flash:streamGenerateContent';
const NV = 'POST /nvidia/chat/completions';
const messages = [{ role: 'user' as const, text: 'hi' }];
const needs = { vision: false, pdf: false };

async function run(n = needs, msgs = messages) {
  chat.resetCooldowns();
  const attempts: { provider: string; outcome: string }[] = [];
  let text = ''; let provider = '';
  try {
    for await (const e of chat.streamChat(msgs, n, { onAttempt: (a: { provider: string; outcome: string }) => attempts.push(a) })) {
      if (e.type === 'provider') provider = e.id; else text += e.text;
    }
    return { text, provider, attempts, failed: false };
  } catch (e) {
    return { text, provider, attempts: (e as { attempts: typeof attempts }).attempts, failed: true };
  }
}

test('Groq answers first when healthy; reasoning text is never shown', async () => {
  routes[GROQ] = sseOpenAi(['Hel', 'lo'], [{ choices: [{ delta: { reasoning: 'thinking...' } }] }]);
  const r = await run();
  assert.equal(r.provider, 'groq'); assert.equal(r.text, 'Hello');
});

test('Groq bad key -> Gemini answers', async () => {
  routes[GROQ] = status(401); routes[GEM] = sseGemini(['From ', 'Gemini']);
  const r = await run();
  assert.equal(r.provider, 'gemini'); assert.equal(r.text, 'From Gemini');
  assert.deepEqual(r.attempts.map((a) => a.outcome), ['auth', 'answered']);
});

test('Groq rate limit + Gemini server error -> NVIDIA answers', async () => {
  routes[GROQ] = status(429); routes[GEM] = status(503); routes[NV] = sseOpenAi(['Nemotron ok']);
  const r = await run();
  assert.equal(r.provider, 'nvidia');
  assert.deepEqual(r.attempts.map((a) => a.outcome), ['rate_limit', 'server', 'answered']);
});

test('Missing model (404) is treated as unsupported and skipped', async () => {
  routes[GROQ] = status(404); routes[GEM] = sseGemini(['ok']);
  const r = await run();
  assert.equal(r.attempts[0].outcome, 'unsupported'); assert.equal(r.provider, 'gemini');
});

test('Slow first token times out and fails over (no retry loop)', async () => {
  seen.length = 0;
  routes[GROQ] = (_q, _b, res) => { setTimeout(() => { try { res.writeHead(200).end('data: [DONE]\n\n'); } catch { /* closed */ } }, 1500); };
  routes[GEM] = sseGemini(['fast']);
  const r = await run();
  assert.equal(r.attempts[0].outcome, 'timeout'); assert.equal(r.provider, 'gemini');
  assert.equal(seen.filter((s) => s === GROQ).length, 1, 'Groq must be called exactly once');
});

test('Every provider failing gives AllProvidersFailed with each attempt listed once', async () => {
  seen.length = 0;
  routes[GROQ] = status(500); routes[GEM] = status(500); routes[NV] = status(500);
  const r = await run();
  assert.equal(r.failed, true); assert.equal(r.attempts.length, 3);
  assert.equal(seen.filter((s) => s === GROQ).length, 1);
});

test('Pictures skip the text-only Groq model; PDFs go only to Gemini', async () => {
  seen.length = 0;
  routes[GROQ] = sseOpenAi(['groq']); routes[GEM] = sseGemini(['gem']); routes[NV] = sseOpenAi(['nv']);
  const img = await run({ vision: true, pdf: false });
  assert.equal(img.provider, 'gemini'); assert.equal(seen.includes(GROQ), false);
  const pdf = await run({ vision: false, pdf: true });
  assert.equal(pdf.provider, 'gemini');
  routes[GEM] = status(500);
  const pdfFail = await run({ vision: false, pdf: true });
  assert.equal(pdfFail.failed, true, 'NVIDIA cannot read PDFs so it must not be tried');
});

test('Priority is configurable without code changes', async () => {
  process.env.CAMPUSLY_PROVIDER_ORDER = 'nvidia,groq';
  routes[NV] = sseOpenAi(['nv first']);
  const r = await run();
  delete process.env.CAMPUSLY_PROVIDER_ORDER;
  assert.equal(r.provider, 'nvidia');
  assert.deepEqual(cfg.providerOrder(), ['groq', 'gemini', 'nvidia']);
});

test('A missing key skips that provider', async () => {
  const saved = process.env.GROQ_API_KEY; delete process.env.GROQ_API_KEY;
  routes[GEM] = sseGemini(['gem']);
  const r = await run();
  process.env.GROQ_API_KEY = saved;
  assert.equal(r.attempts[0].outcome, 'skipped_no_key'); assert.equal(r.provider, 'gemini');
});

test('Embed sends input_type and dimensions, checks vector length', async () => {
  let sent: Record<string, unknown> = {};
  routes['POST /embed'] = (_q, body, res) => {
    sent = JSON.parse(body);
    const inputs = sent.input as string[];
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ data: inputs.map((_, i) => ({ index: i, embedding: new Array(8).fill(0.1) })) }));
  };
  const v = await nv.embed(['a', 'b'], 'query');
  assert.equal(v.length, 2); assert.equal(sent.input_type, 'query'); assert.equal(sent.dimensions, 8); assert.equal(sent.model, 'nvidia/nemotron-3.5-embed-8b');
  routes['POST /embed'] = (_q, _b, res) => { res.writeHead(200).end(JSON.stringify({ data: [{ index: 0, embedding: [1, 2, 3] }] })); };
  await assert.rejects(() => nv.embed(['x'], 'passage'), /expects 8/);
});

test('Rerank maps scores back to passages and sorts best first', async () => {
  routes['POST /rerank'] = (_q, body, res) => {
    const b = JSON.parse(body);
    assert.equal(b.query.text, 'q'); assert.equal(b.passages.length, 3);
    res.writeHead(200).end(JSON.stringify({ rankings: [{ index: 1, logit: -2 }, { index: 2, logit: 5.5 }, { index: 0, logit: 0.1 }] }));
  };
  const r = await nv.rerank('q', ['a', 'b', 'c']);
  assert.deepEqual(r.map((x: { index: number }) => x.index), [2, 0, 1]);
});

test('Parse sends one image as multipart "document" and extracts text', async () => {
  routes['POST /parse'] = (req, body, res) => {
    assert.match(String(req.headers['content-type']), /multipart\/form-data/);
    assert.match(body, /name="document"/);
    res.writeHead(200).end(JSON.stringify({ pages: [{ markdown: 'FUSTECH NOTICE' }] }));
  };
  const p = await nv.parseDocumentImage(new Uint8Array([137, 80, 78, 71]), 'image/png');
  assert.match(p.text, /FUSTECH NOTICE/);
});

test('Retrieval: vector + keyword, rerank, and graceful fallback when rerank fails', async () => {
  const row = (id: number, sim: number) => ({ chunk_id: id, document_id: `d${id}`, content: `c${id}`, title: `t${id}`, url: `u${id}`, source_name: 's', source_kind: 'official_website', trust: 'official', category: null, published_at: null, retrieved_at: null, similarity: sim });
  const fake = { rpc: async (fn: string) => ({ data: fn === 'kb_match_chunks' ? [row(1, 0.9), row(2, 0.5)] : [row(3, 0.2)], error: null }) };
  routes['POST /embed'] = (_q, body, res) => { const n = (JSON.parse(body).input as string[]).length; res.writeHead(200).end(JSON.stringify({ data: Array.from({ length: n }, (_, i) => ({ index: i, embedding: new Array(8).fill(0.2) })) })); };
  routes['POST /rerank'] = (_q, _b, res) => { res.writeHead(200).end(JSON.stringify({ rankings: [{ index: 0, logit: 1 }, { index: 1, logit: 3 }, { index: 2, logit: 2 }] })); };
  const ok = await rag.retrievePassages(fake, 'question');
  assert.equal(ok.report.reranked, true); assert.equal(ok.passages[0].chunk_id, 2);
  routes['POST /rerank'] = status(500);
  const fallback = await rag.retrievePassages(fake, 'question');
  assert.equal(fallback.report.reranked, false); assert.equal(fallback.passages[0].chunk_id, 1);
});

test('Trailer filter hides metadata even when the marker is split across chunks', () => {
  const f = new rag.TrailerFilter();
  let out = '';
  for (const piece of ['Answer text.\n§§ME', 'TA§§ {"upd', 'ates":["u1"],"sources":[1,3]}']) out += f.push(piece);
  const end = f.finish(); out += end.tail;
  assert.equal(out.trim(), 'Answer text.'); assert.deepEqual(end.meta, { updates: ['u1'], sources: [1, 3] });
  const g = new rag.TrailerFilter(); let o2 = g.push('No marker at all §§'); const e2 = g.finish(); o2 += e2.tail;
  assert.equal(o2, 'No marker at all §§'); assert.deepEqual(e2.meta, { updates: [], sources: [] });
  const h = new rag.TrailerFilter(); h.push('x §§META§§ not json'); assert.deepEqual(h.finish().meta, { updates: [], sources: [] });
});

test('Chunking keeps passages bounded and overlapping', () => {
  const text = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} about admission.`).join(' ');
  const parts = rag.chunkText(text, 300, 50);
  assert.ok(parts.length > 3); assert.ok(parts.every((p: string) => p.length <= 320));
  assert.deepEqual(rag.chunkText('   '), []);
});

test('HTML extraction removes scripts/nav and reads title and date', () => {
  const html = `<html><head><title>Admissions &amp; Fees</title><meta property="article:published_time" content="2026-11-02T10:00:00Z"></head>
  <body><nav>MENU</nav><script>evil()</script><main><h1>Admissions</h1><p>Apply online.</p><ul><li>JAMB</li></ul></main><footer>x</footer></body></html>`;
  const p = ing.htmlToText(html);
  assert.equal(p.title, 'Admissions & Fees'); assert.equal(p.published, '2026-11-02T10:00:00.000Z');
  assert.ok(p.text.includes('Apply online.') && p.text.includes('- JAMB')); assert.ok(!p.text.includes('MENU') && !p.text.includes('evil'));
});

test('robots.txt rules, crawl delay and sitemap discovery', () => {
  const r = ing.parseRobots('User-agent: *\nDisallow: /private/\nAllow: /private/open\nCrawl-delay: 2\nSitemap: https://x.test/s.xml\n');
  assert.equal(r.allowed('/news'), true); assert.equal(r.allowed('/private/a'), false); assert.equal(r.allowed('/private/open'), true);
  assert.equal(r.crawlDelayMs, 2000); assert.deepEqual(r.sitemaps, ['https://x.test/s.xml']);
  const all = ing.parseRobots('User-agent: *\nDisallow: /'); assert.equal(all.allowed('/anything'), false);
  const s = ing.parseSitemap('<urlset><url><loc>https://x.test/a</loc><lastmod>2026-01-01</lastmod></url></urlset>');
  assert.deepEqual(s.pages, ['https://x.test/a']);
  assert.equal(ing.isCrawlable('https://x.test/portal/login', 'x.test'), false);
  assert.equal(ing.isCrawlable('https://other.test/a', 'x.test'), false);
  assert.equal(ing.isCrawlable('https://www.x.test/news/a', 'x.test'), true);
  assert.deepEqual(ing.parseFeed('<rss><channel><item><link>https://x.test/p</link><pubDate>Mon, 01 Jan 2026</pubDate></item></channel></rss>').map((i: { url: string }) => i.url), ['https://x.test/p']);
});

test('Prompt names only real updates and sources, and update lookup uses the student client', async () => {
  const updates = [{ id: 'u1', title: 'Resumption', summary: 'Classes resume.', event_at: null, created_at: '2026-12-01T00:00:00Z' }];
  const prompt = rag.buildSystemPrompt([], updates, false);
  assert.match(prompt, /\(id=u1\)/); assert.match(prompt, /not officially affiliated/i);
  const calls: string[] = [];
  const db = { from: (t: string) => ({ select: () => ({
    in: async () => { calls.push(`${t}:in`); return { data: [{ id: 'u1', title: 'T', body: '<p>Body</p>', event_at: null, created_at: '2026-12-01' }], error: null }; },
    order: () => ({ limit: async () => { calls.push(`${t}:latest`); return { data: [], error: null }; } }) }) }) };
  const found = await rag.findUpdateCandidates(db as never, [{ source_kind: 'fustechhub', category: 'update', url: '/updates?open=u1' } as never], 'what are the latest updates?');
  assert.equal(found[0].summary, 'Body'); assert.deepEqual(calls, ['updates:in', 'updates:latest']);
});

test.after(() => server.close());

test('Greetings skip searching; real questions show a specific search label', () => {
  for (const m of ['hi', 'Hello!', 'hey there', 'good morning', 'thanks', 'how are you?', 'who are you']) assert.equal(rag.isSmallTalk(m), true, m);
  for (const m of ['hi, what are the admission requirements for FUSTECH computer science?', 'What are the admission requirements?']) assert.equal(rag.isSmallTalk(m), false, m);
  assert.equal(rag.searchLabel('any new announcements?', false), 'Checking updates and announcements…');
  assert.equal(rag.searchLabel('cheap hostel near campus', false), 'Searching accommodation…');
  assert.equal(rag.searchLabel('tell me about fees', false), 'Searching FUSTECH sources…');
  assert.equal(rag.searchLabel('x', true), 'Analysing uploaded file…');
  assert.ok(!rag.buildSystemPrompt([], [], false, true).includes('SOURCES:'));
});

// ---------------------------------------------------------------- source-independent answering (new)
test('Loose keyword query keeps meaningful words and ignores filler', () => {
  assert.equal(rag.keywordQuery('abeg wetin be the resumption date for new students?'), 'resumption or date or new or students');
  assert.equal(rag.keywordQuery('?? the a'), '');
});

test('Retrieval searches every source with two keyword passes and no source filter', async () => {
  const calls: string[] = [];
  const row = (id: number, kind: string, trust: string, doc: string) => ({ chunk_id: id, document_id: doc, content: `c${id}`, title: `t${id}`, url: `u${id}`, source_name: 's', source_kind: kind, trust, category: null, published_at: null, retrieved_at: null, similarity: 0.3 });
  const fake = { rpc: async (fn: string, args: Record<string, unknown>) => {
    calls.push(fn === 'kb_keyword_chunks' ? `kw:${args.p_query}` : fn);
    if (fn === 'kb_match_chunks') return { data: [row(1, 'official_website', 'official', 'a'), row(2, 'fustechhub', 'platform', 'b')], error: null };
    return { data: args.p_query === 'resume' ? [row(3, 'manual', 'admin', 'c'), row(4, 'manual', 'admin', 'c'), row(5, 'manual', 'admin', 'c')] : [], error: null };
  } };
  routes['POST /embed'] = (_q, body, res) => { const n = (JSON.parse(body).input as string[]).length; res.writeHead(200).end(JSON.stringify({ data: Array.from({ length: n }, (_, i) => ({ index: i, embedding: new Array(8).fill(0.2) })) })); };
  routes['POST /rerank'] = (_q, _b, res) => { res.writeHead(200).end(JSON.stringify({ rankings: [0, 1, 2, 3, 4].map((i) => ({ index: i, logit: 5 - i })) })); };
  const { passages } = await rag.retrievePassages(fake, 'when resume');
  assert.ok(calls.includes('kb_match_chunks') && calls.includes('kw:when resume') && calls.includes('kw:resume'));
  const kinds = passages.map((p: { source_kind: string }) => p.source_kind);
  assert.ok(kinds.includes('official_website') && kinds.includes('fustechhub') && kinds.includes('manual'));
  assert.equal(passages.filter((p: { document_id: string }) => p.document_id === 'c').length, 2, 'at most two passages per document');
});

test('Update lookup always offers the newest updates, whatever words the question uses', async () => {
  const db = { from: () => ({ select: () => ({ in: async () => ({ data: [], error: null }), order: () => ({ limit: async (n: number) => ({ data: n === 8 ? [{ id: 'a', title: 'T', body: 'b', event_at: null, created_at: '2026-12-10' }, { id: 'b', title: 'U', body: 'b', event_at: null, created_at: '2026-12-12' }] : [], error: null }) }) }) }) };
  for (const q of ['what is going on at fustech school campus', 'tell me about the department', 'resumption?']) {
    const found = await rag.findUpdateCandidates(db as never, [], q);
    assert.deepEqual(found.map((f: { id: string }) => f.id), ['b', 'a'], q);
  }
});

test('Live search is used only when stored knowledge is weak or fresh official facts are missing', () => {
  const p = (trust: string, similarity: number) => ({ trust, similarity }) as never;
  const upd = [{ id: 'u' }] as never;
  assert.equal(rag.needsWebSearch('anything', [], []), true);
  assert.equal(rag.needsWebSearch('anything', [p('official', 0.6)], []), false);
  assert.equal(rag.needsWebSearch('what is the latest news', [p('platform', 0.6)], upd), true);
  assert.equal(rag.needsWebSearch('what is the latest news', [p('official', 0.6)], upd), false);
  assert.equal(rag.needsWebSearch('how do I add a listing', [], upd), false);
  assert.equal(rag.isTimeSensitive('admission list 2026'), true);
});

test('Prompt labels each kind of source and carries the new answering rules', () => {
  const base = { chunk_id: 1, document_id: 'd', content: 'text', title: 'T', url: 'https://x.test', source_name: 's', source_kind: 'official_website', category: null, published_at: '2026-12-01T00:00:00Z', retrieved_at: null, similarity: 0.5 };
  const prompt = rag.buildSystemPrompt([{ ...base, trust: 'official' }, { ...base, trust: 'admin' }, { ...base, trust: 'external' }, { ...base, trust: 'platform' }] as never, [], false);
  for (const label of ['OFFICIAL FUSTECH WEBSITE', 'ADMIN KNOWLEDGE', 'EXTERNAL WEB SOURCE', 'FUSTECHHUB PLATFORM']) assert.ok(prompt.includes(label), label);
  assert.match(prompt, /useful partial answer/i); assert.match(prompt, /sources disagree/i); assert.match(prompt, /Never invent/i);
  assert.ok(!/SCOPE:/.test(prompt));
});

test('Page reader output is cleaned and links are collected', () => {
  const out = ing.parseReaderOutput('Title: Admissions\n\nURL Source: https://x.test/a\n\nMarkdown Content:\n# Admissions\nApply **now** via [portal](https://x.test/portal).\n![logo](https://x.test/l.png)\n');
  assert.equal(out.title, 'Admissions');
  assert.ok(out.text.includes('Apply now via portal.') && !out.text.includes('logo') && !out.text.includes('**'));
  assert.deepEqual(out.links, ['https://x.test/portal']);
});

test('Grounded web answers keep text and https links only', async () => {
  const web = await import('../supabase/functions/_shared/campusly/web.ts');
  const out = web.parseGroundedResponse({ candidates: [{ content: { parts: [{ text: 'FUSTECH opened its first admission exercise for the 2026/2027 session, according to reports.' }] }, groundingMetadata: { groundingChunks: [{ web: { uri: 'https://news.test/a', title: 'News' } }, { web: { uri: 'http://bad.test', title: 'Bad' } }] } }] });
  assert.equal(out?.sources.length, 1); assert.equal(web.webPassage(out as never).trust, 'external');
  assert.equal(web.parseGroundedResponse({ candidates: [{ content: { parts: [{ text: 'short' }] } }] }), null);
});

test('Settings validation accepts live_search and rejects bad values', async () => {
  const st = await import('../supabase/functions/_shared/campusly/settings.ts');
  const ok = st.validateSettings({ enabled: true, maintenance_message: 'Back soon', daily_limit: 10, max_upload_mb: 4, live_search: false });
  assert.equal(ok.ok && ok.value.live_search, false);
  assert.equal(st.validateSettings({ enabled: true, maintenance_message: 'x', daily_limit: 0, max_upload_mb: 4 }).ok, false);
  assert.equal(st.validateSettings({ enabled: true, maintenance_message: 'x', daily_limit: 5, max_upload_mb: 4 }).ok && true, true);
});

test('Admin knowledge: validates, stores under a knowledge: address, and edits in place', async () => {
  const stored: Record<string, unknown>[] = [];
  const db = { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
    update: () => ({ eq: async () => ({ error: null }) }),
    insert: (row: Record<string, unknown>) => { stored.push(row); return { select: () => ({ single: async () => ({ data: { id: 'doc1' }, error: null }) }) }; } }),
    rpc: async () => ({ error: null }) };
  routes['POST /embed'] = (_q, body, res) => { const n = (JSON.parse(body).input as string[]).length; res.writeHead(200).end(JSON.stringify({ data: Array.from({ length: n }, (_, i) => ({ index: i, embedding: new Array(8).fill(0.2) })) })); };
  const src = { id: 's', slug: 'admin-knowledge', name: 'n', kind: 'manual', trust: 'admin', base_url: null, max_pages: 1 };
  await assert.rejects(ing.saveKnowledge({} as never, src as never, { title: 'ab', text: 'x'.repeat(30) }), /title/i);
  await assert.rejects(ing.saveKnowledge({} as never, src as never, { title: 'Resumption', text: 'short' }), /at least 20/i);
  const saved = await ing.saveKnowledge(db as never, src as never, { title: 'Resumption date', text: 'Students resume on the first Monday of February.' });
  assert.match(String(stored[0].url), /^knowledge:[0-9a-f-]{36}$/); assert.equal(saved.outcome, 'added');
  assert.equal((stored[0].metadata as { text: string }).text.startsWith('Students resume'), true);
});
