// Knowledge-base ingestion.
//   * Official website: polite crawl (robots.txt, sitemap or RSS discovery, delay between pages, public pages only).
//   * FUSTECHHub data: published updates and published accommodation, read straight from our own database.
// Everything is de-duplicated by content hash, so unchanged pages are not embedded again.

import { embed, parseDocumentImage } from './nvidia.ts';
import { chunkText } from './rag.ts';

// A very small view of the Supabase client: enough for these queries, easy to fake in tests.
// deno-lint-ignore no-explicit-any
export type Db = any;

export const USER_AGENT = 'FUSTECHHubBot/1.0 (+student platform; polite crawler; respects robots.txt)';
const MAX_HTML_BYTES = 1_500_000;
const PAGE_DELAY_MS = 800;
/** New or changed pages processed per run. Keeps one run inside the function time limit. */
export const PAGES_PER_RUN = 12;

export interface SourceRow {
  id: string;
  slug: string;
  name: string;
  kind: 'official_website' | 'external' | 'fustechhub' | 'manual';
  trust: string;
  base_url: string | null;
  max_pages: number;
}

export interface RunSummary {
  source: string;
  discovered: number;
  added: number;
  updated: number;
  unchanged: number;
  failed: number;
  removed: number;
  skippedByRobots: number;
  notes: string[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------- robots.txt
export interface Robots {
  allowed(path: string): boolean;
  crawlDelayMs: number;
  sitemaps: string[];
}

export function parseRobots(text: string): Robots {
  const disallow: string[] = [];
  const allow: string[] = [];
  const sitemaps: string[] = [];
  let delay = 0;
  let applies = false;
  let groupHasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === 'sitemap') {
      sitemaps.push(value);
    } else if (field === 'user-agent') {
      if (!groupHasAgent) applies = false;
      groupHasAgent = true;
      const agent = value.toLowerCase();
      if (agent === '*' || 'fustechhubbot'.includes(agent) && agent.length > 2) applies = true;
    } else {
      groupHasAgent = false;
      if (!applies) continue;
      if (field === 'disallow' && value) disallow.push(value);
      if (field === 'allow' && value) allow.push(value);
      if (field === 'crawl-delay') delay = Math.min(Math.max(Number(value) || 0, 0), 10) * 1000;
    }
  }
  const matches = (rule: string, path: string) => {
    const pattern = rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$');
    return new RegExp(`^${pattern}`).test(path);
  };
  return {
    sitemaps,
    crawlDelayMs: delay,
    allowed(path: string) {
      let best = { len: -1, allow: true };
      for (const r of disallow) if (matches(r, path) && r.length > best.len) best = { len: r.length, allow: false };
      for (const r of allow) if (matches(r, path) && r.length >= best.len) best = { len: r.length, allow: true };
      return best.allow;
    },
  };
}

// ---------------------------------------------------------------- fetching
async function fetchText(url: string, timeoutMs = 15_000): Promise<{ ok: boolean; status: number; type: string; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xml,text/xml,application/rss+xml;q=0.9,*/*;q=0.5' },
      redirect: 'follow',
      signal: controller.signal,
    });
    const type = response.headers.get('content-type') ?? '';
    const buffer = await response.arrayBuffer();
    const bytes = buffer.byteLength > MAX_HTML_BYTES ? buffer.slice(0, MAX_HTML_BYTES) : buffer;
    return { ok: response.ok, status: response.status, type, text: new TextDecoder().decode(bytes) };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- reader fallback
// Some sites need JavaScript or block plain downloads. A page-reader service opens the page like a
// browser and returns its text. It is used only when a direct download fails or comes back empty.
const READER_BASE = 'https://r.jina.ai/';

export function parseReaderOutput(raw: string): { title: string; text: string; links: string[] } {
  const title = /^Title:\s*(.+)$/m.exec(raw)?.[1]?.trim() ?? '';
  const marker = raw.indexOf('Markdown Content:');
  const body = marker >= 0 ? raw.slice(marker + 'Markdown Content:'.length) : raw;
  const links = [...body.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
  const text = body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/[*_`]{1,3}/g, '')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  return { title, text, links: [...new Set(links)] };
}

export async function fetchViaReader(url: string): Promise<{ ok: boolean; title: string; text: string; links: string[]; error: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40_000);
  try {
    const headers: Record<string, string> = { Accept: 'text/plain', 'User-Agent': USER_AGENT };
    const key = Deno_env('JINA_API_KEY');
    if (key) headers.Authorization = `Bearer ${key}`;
    const response = await fetch(`${READER_BASE}${url}`, { headers, signal: controller.signal });
    if (!response.ok) return { ok: false, title: '', text: '', links: [], error: `reader HTTP ${response.status}` };
    const parsed = parseReaderOutput((await response.text()).slice(0, MAX_HTML_BYTES));
    if (parsed.text.length < 120) return { ok: false, ...parsed, error: 'reader returned too little text' };
    return { ok: true, ...parsed, error: '' };
  } catch (error) {
    return { ok: false, title: '', text: '', links: [], error: `reader failed: ${(error as Error).message}` };
  } finally {
    clearTimeout(timer);
  }
}

function Deno_env(name: string): string | undefined {
  const g = globalThis as unknown as { Deno?: { env: { get(n: string): string | undefined } }; process?: { env: Record<string, string | undefined> } };
  const v = g.Deno ? g.Deno.env.get(name) : g.process?.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

/** Reads one page: direct download first, then the page reader. Throws a plain-language error. */
export async function readPage(url: string): Promise<{ title: string; text: string; published: string | null; via: 'direct' | 'reader' }> {
  let directError = '';
  try {
    const page = await fetchText(url);
    if (page.ok && (/html/i.test(page.type) || /<html/i.test(page.text))) {
      const parsed = htmlToText(page.text);
      if (parsed.text.length >= 120 && !BLOCK_HINT.test(parsed.text.slice(0, 400))) return { ...parsed, via: 'direct' };
      directError = 'the page had too little readable text or a bot check';
    } else {
      directError = page.ok ? 'not a web page' : `HTTP ${page.status}`;
    }
  } catch (error) {
    directError = (error as Error).message;
  }
  const reader = await fetchViaReader(url);
  if (reader.ok) return { title: reader.title, text: reader.text, published: null, via: 'reader' };
  throw new Error(`Could not read this page (${directError}; ${reader.error}).`);
}

// ---------------------------------------------------------------- discovery
export function parseSitemap(xml: string): { pages: string[]; sitemaps: string[]; dates: Record<string, string> } {
  const pages: string[] = [];
  const sitemaps: string[] = [];
  const dates: Record<string, string> = {};
  const isIndex = /<sitemapindex/i.test(xml);
  for (const m of xml.matchAll(/<(url|sitemap)>([\s\S]*?)<\/\1>/gi)) {
    const loc = /<loc>\s*([^<\s]+)\s*<\/loc>/i.exec(m[2])?.[1];
    if (!loc) continue;
    const decoded = loc.replace(/&amp;/g, '&');
    if (isIndex || m[1].toLowerCase() === 'sitemap') sitemaps.push(decoded);
    else {
      pages.push(decoded);
      const last = /<lastmod>\s*([^<\s]+)\s*<\/lastmod>/i.exec(m[2])?.[1];
      if (last) dates[decoded] = last;
    }
  }
  return { pages, sitemaps, dates };
}

export function parseFeed(xml: string): { url: string; date?: string }[] {
  const out: { url: string; date?: string }[] = [];
  for (const m of xml.matchAll(/<(item|entry)[\s>]([\s\S]*?)<\/\1>/gi)) {
    const link = /<link[^>]*href="([^"]+)"/i.exec(m[2])?.[1] ?? /<link>\s*([^<\s]+)\s*<\/link>/i.exec(m[2])?.[1];
    const date = /<(?:pubDate|published|updated|dc:date)>\s*([^<]+?)\s*<\/(?:pubDate|published|updated|dc:date)>/i.exec(m[2])?.[1];
    if (link) out.push({ url: link.replace(/&amp;/g, '&'), date });
  }
  return out;
}

const SKIP_EXT = /\.(?:jpe?g|png|gif|webp|svg|ico|css|js|zip|rar|docx?|xlsx?|pptx?|mp[34]|avi|mov|woff2?)$/i;
const SKIP_PATH = /\/(?:wp-admin|wp-login|login|signin|sign-in|register|portal|admin|cart|checkout|account|my-account|wp-json|xmlrpc)(?:\/|$|\?)/i;

export function isCrawlable(url: string, host: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    if (u.hostname.replace(/^www\./, '') !== host.replace(/^www\./, '')) return false;
    return !SKIP_EXT.test(u.pathname) && !SKIP_PATH.test(u.pathname) && !u.search.includes('replytocom');
  } catch {
    return false;
  }
}

export function extractLinks(html: string, base: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"'#]+)["']/gi)) {
    try {
      const u = new URL(m[1].replace(/&amp;/g, '&'), base);
      u.hash = '';
      out.add(u.toString());
    } catch {
      /* ignore bad links */
    }
  }
  return [...out];
}

// ---------------------------------------------------------------- HTML to text
export interface PageText {
  title: string;
  text: string;
  published: string | null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…' };

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

export function htmlToText(html: string): PageText {
  const meta = (name: string) => {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${name}["']`, 'i');
    return re.exec(html)?.[1] ?? re2.exec(html)?.[1] ?? null;
  };
  const title = decodeEntities(
    (meta('og:title') ?? /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').replace(/\s+/g, ' ').trim(),
  );
  const published =
    meta('article:published_time') ?? meta('og:updated_time') ?? /<time[^>]+datetime=["']([^"']+)["']/i.exec(html)?.[1] ?? null;

  let body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|nav|header|footer|form|aside|iframe)[\s\S]*?<\/\1>/gi, ' ');
  const main = /<(main|article)[\s>][\s\S]*?<\/\1>/i.exec(body);
  if (main) body = main[0];
  body = body
    .replace(/<\/(p|div|section|li|h[1-6]|tr|br)>|<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, ' ');
  const text = decodeEntities(body)
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  const when = published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : null;
  return { title, text, published: when };
}

// ---------------------------------------------------------------- storing documents
interface DocInput {
  url: string;
  externalId?: string | null;
  title: string;
  category: string | null;
  publishedAt: string | null;
  text: string;
  metadata?: Record<string, unknown>;
}

type Outcome = 'added' | 'updated' | 'unchanged';

export async function storeDocument(db: Db, source: SourceRow, doc: DocInput): Promise<Outcome> {
  const hash = await sha256(`${doc.title}\n${doc.text}`);
  const { data: existing } = await db
    .from('kb_documents')
    .select('id,content_hash,status')
    .eq('source_id', source.id)
    .eq('url', doc.url)
    .maybeSingle();

  if (existing && existing.content_hash === hash && existing.status === 'ready') {
    await db.from('kb_documents').update({ retrieved_at: new Date().toISOString() }).eq('id', existing.id);
    return 'unchanged';
  }

  const now = new Date().toISOString();
  const row = {
    source_id: source.id,
    url: doc.url,
    external_id: doc.externalId ?? null,
    title: doc.title || doc.url,
    category: doc.category,
    published_at: doc.publishedAt,
    retrieved_at: now,
    content_updated_at: now,
    content_hash: hash,
    status: 'pending',
    error: null,
    metadata: doc.metadata ?? {},
  };
  const saved = existing
    ? await db.from('kb_documents').update(row).eq('id', existing.id).select('id').single()
    : await db.from('kb_documents').insert(row).select('id').single();
  if (saved.error) throw new Error(saved.error.message);
  const documentId = saved.data.id as string;

  try {
    const pieces = chunkText(`${doc.title}\n\n${doc.text}`);
    if (pieces.length === 0) throw new Error('No readable text on this page.');
    const vectors = await embed(pieces, 'passage');
    const payload = pieces.map((content, index) => ({ index, content, embedding: `[${vectors[index].join(',')}]` }));
    const { error } = await db.rpc('kb_replace_chunks', { p_document_id: documentId, p_chunks: payload });
    if (error) throw new Error(error.message);
    await db.from('kb_documents').update({ status: 'ready', error: null }).eq('id', documentId);
  } catch (error) {
    await db.from('kb_documents').update({ status: 'failed', error: String((error as Error).message).slice(0, 300) }).eq('id', documentId);
    throw error;
  }
  return existing ? 'updated' : 'added';
}

// ---------------------------------------------------------------- official website
export async function ingestWebsite(db: Db, source: SourceRow, log: (s: string) => void = () => {}): Promise<RunSummary> {
  const summary: RunSummary = { source: source.slug, discovered: 0, added: 0, updated: 0, unchanged: 0, failed: 0, removed: 0, skippedByRobots: 0, notes: [] };
  if (!source.base_url) throw new Error('This source has no website address yet. Set it in the admin page first.');
  const base = new URL(source.base_url);
  const origin = base.origin;

  // robots.txt
  let robots = parseRobots('');
  try {
    const r = await fetchText(`${origin}/robots.txt`);
    if (r.ok) robots = parseRobots(r.text);
    else summary.notes.push(`robots.txt returned ${r.status}; crawling public pages only.`);
  } catch {
    summary.notes.push('robots.txt could not be fetched; crawling public pages only.');
  }
  const delay = Math.max(PAGE_DELAY_MS, robots.crawlDelayMs);

  // Discovery: sitemap first, then RSS/Atom, then links from the home page.
  const found = new Map<string, string | undefined>();
  const sitemapQueue = [...new Set([...robots.sitemaps, `${origin}/sitemap.xml`, `${origin}/wp-sitemap.xml`, `${origin}/sitemap_index.xml`])];
  const seenMaps = new Set<string>();
  while (sitemapQueue.length && seenMaps.size < 25 && found.size < source.max_pages * 3) {
    const map = sitemapQueue.shift() as string;
    if (seenMaps.has(map)) continue;
    seenMaps.add(map);
    try {
      const r = await fetchText(map);
      if (!r.ok) continue;
      const parsed = parseSitemap(r.text);
      sitemapQueue.push(...parsed.sitemaps);
      for (const p of parsed.pages) found.set(p, parsed.dates[p]);
    } catch {
      /* try the next one */
    }
  }
  if (found.size === 0) {
    for (const feedPath of ['/feed', '/feed/', '/rss.xml', '/atom.xml']) {
      try {
        const r = await fetchText(`${origin}${feedPath}`);
        if (r.ok && /<(rss|feed)/i.test(r.text)) {
          for (const item of parseFeed(r.text)) found.set(item.url, item.date);
          summary.notes.push(`Discovered pages from ${feedPath}.`);
          break;
        }
      } catch {
        /* next */
      }
    }
  }
  if (found.size === 0) {
    let links: string[] = [];
    try {
      const home = await fetchText(source.base_url);
      links = extractLinks(home.text, source.base_url);
    } catch {
      /* the page reader is tried next */
    }
    if (links.length === 0) {
      const reader = await fetchViaReader(source.base_url);
      links = reader.links;
      if (reader.ok) summary.notes.push('The home page was read with the page reader.');
      else if (links.length === 0) throw new Error(`The website could not be reached (${reader.error}).`);
    }
    found.set(source.base_url, undefined);
    for (const link of links) found.set(link, undefined);
    summary.notes.push('No sitemap or feed found; used links from the home page.');
  }

  const urls = [...found.keys()]
    .filter((u) => isCrawlable(u, base.hostname))
    .filter((u) => {
      const ok = robots.allowed(new URL(u).pathname);
      if (!ok) summary.skippedByRobots += 1;
      return ok;
    })
    .slice(0, source.max_pages);
  summary.discovered = urls.length;

  // Pages we have already stored and that the sitemap says are unchanged do not need a download.
  const { data: known } = await db.from('kb_documents').select('url,retrieved_at,content_updated_at,status').eq('source_id', source.id);
  const knownMap = new Map<string, { retrieved_at: string | null; status: string }>((known ?? []).map((k: { url: string; retrieved_at: string | null; status: string }) => [k.url, k]));

  let work = 0;
  for (const url of urls) {
    if (work >= PAGES_PER_RUN) {
      summary.notes.push('Run limit reached; the remaining pages will be picked up on the next run.');
      break;
    }
    const prior = knownMap.get(url);
    const lastmod = found.get(url);
    if (prior && prior.status === 'ready' && lastmod && prior.retrieved_at && Date.parse(lastmod) <= Date.parse(prior.retrieved_at)) {
      summary.unchanged += 1;
      continue;
    }
    work += 1;
    await sleep(delay);
    try {
      const parsed = await readPage(url);
      const doc: DocInput = { url, title: parsed.title, text: parsed.text, category: 'website', publishedAt: parsed.published ?? (lastmod && !Number.isNaN(Date.parse(lastmod)) ? new Date(lastmod).toISOString() : null) };
      const outcome = await storeDocument(db, source, doc);
      summary[outcome] += 1;
    } catch (error) {
      summary.failed += 1;
      log(`${url}: ${(error as Error).message}`);
      if (summary.notes.length < 8) summary.notes.push(`${url}: ${(error as Error).message}`);
    }
  }
  return summary;
}

/** Reads a notice picture or scanned page and stores its text. Used by the admin page for official notices. */
export async function ingestImageDocument(db: Db, source: SourceRow, input: { url: string; title: string; bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' }): Promise<Outcome> {
  const parsed = await parseDocumentImage(input.bytes, input.mime);
  if (parsed.text.length < 40) throw new Error('No readable text was found in this image.');
  return storeDocument(db, source, { url: input.url, title: input.title, text: parsed.text, category: 'notice', publishedAt: null });
}

// ---------------------------------------------------------------- FUSTECHHub data
export async function syncFustechhub(db: Db, updatesSource: SourceRow, accommodationSource: SourceRow): Promise<RunSummary[]> {
  const out: RunSummary[] = [];

  // Published updates (the table is public by design, so everything here is already visible to students).
  {
    const s: RunSummary = { source: updatesSource.slug, discovered: 0, added: 0, updated: 0, unchanged: 0, failed: 0, removed: 0, skippedByRobots: 0, notes: [] };
    const { data, error } = await db.from('updates').select('id,title,body,event_at,created_at').order('created_at', { ascending: false }).limit(updatesSource.max_pages);
    if (error) throw new Error(error.message);
    s.discovered = data.length;
    const keep = new Set<string>();
    for (const u of data as { id: string; title: string; body: string | null; event_at: string | null; created_at: string }[]) {
      const url = `/updates?open=${u.id}`;
      keep.add(url);
      try {
        const text = (u.body ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
        const outcome = await storeDocument(db, updatesSource, {
          url,
          externalId: u.id,
          title: u.title,
          text: `${text}${u.event_at ? `\nEvent date: ${u.event_at.slice(0, 10)}` : ''}`,
          category: 'update',
          publishedAt: u.created_at,
        });
        s[outcome] += 1;
      } catch (e) {
        s.failed += 1;
        s.notes.push(`${u.title}: ${(e as Error).message}`);
      }
    }
    s.removed = await removeMissing(db, updatesSource.id, keep);
    out.push(s);
  }

  // Published accommodation.
  {
    const s: RunSummary = { source: accommodationSource.slug, discovered: 0, added: 0, updated: 0, unchanged: 0, failed: 0, removed: 0, skippedByRobots: 0, notes: [] };
    const { data, error } = await db.rpc('public_list_accommodation');
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as { id: string; title: string; area: string; annual_price_naira: number; max_capacity: number | null; short_description: string; facilities: string[]; created_at: string }[];
    s.discovered = rows.length;
    const keep = new Set<string>();
    for (const l of rows) {
      const url = `/accommodation/${l.id}`;
      keep.add(url);
      try {
        const text = [
          `Area: ${l.area}`,
          `Yearly rent: ₦${Number(l.annual_price_naira).toLocaleString('en-NG')}`,
          l.max_capacity ? `Maximum occupants: ${l.max_capacity}` : '',
          l.facilities?.length ? `Facilities: ${l.facilities.join(', ')}` : '',
          l.short_description,
        ].filter(Boolean).join('\n');
        const outcome = await storeDocument(db, accommodationSource, { url, externalId: l.id, title: l.title, text, category: 'accommodation', publishedAt: l.created_at });
        s[outcome] += 1;
      } catch (e) {
        s.failed += 1;
        s.notes.push(`${l.title}: ${(e as Error).message}`);
      }
    }
    s.removed = await removeMissing(db, accommodationSource.id, keep);
    out.push(s);
  }
  return out;
}

async function removeMissing(db: Db, sourceId: string, keep: Set<string>): Promise<number> {
  const { data } = await db.from('kb_documents').select('id,url').eq('source_id', sourceId);
  const gone = ((data ?? []) as { id: string; url: string }[]).filter((d) => !keep.has(d.url)).map((d) => d.id);
  if (gone.length) await db.from('kb_documents').delete().in('id', gone);
  return gone.length;
}

// ---------------------------------------------------------------- diagnosis (no embedding, nothing stored)
export interface DiagStep {
  name: string;
  ok: boolean;
  detail: string;
}

const BLOCK_HINT = /just a moment|cf-chl|attention required|access denied|captcha|enable javascript/i;

/** Looks at the website the same way the crawler does and explains what it finds. Reads at most about 8 pages. */
export async function diagnoseWebsite(baseUrl: string): Promise<{ steps: DiagStep[]; samples: string[] }> {
  const steps: DiagStep[] = [];
  const found = new Map<string, string | undefined>();
  const origin = new URL(baseUrl).origin;
  const host = new URL(baseUrl).hostname;
  const say = (name: string, ok: boolean, detail: string) => steps.push({ name, ok, detail });

  // 1. Home page
  let homeHtml = '';
  try {
    const r = await fetchText(baseUrl);
    homeHtml = r.text;
    const text = htmlToText(r.text);
    const links = extractLinks(r.text, baseUrl).filter((u) => isCrawlable(u, host));
    const blocked = !r.ok && [401, 403, 429, 503].includes(r.status);
    if (blocked || (r.ok && BLOCK_HINT.test(r.text.slice(0, 4000)) && text.text.length < 400)) {
      say('Home page', false, `The site answered ${r.status} and looks like it blocks automatic readers (bot protection). Campusly cannot read it while that is on.`);
    } else if (!r.ok) {
      say('Home page', false, `The site answered with error ${r.status}.`);
    } else if (text.text.length < 120) {
      say('Home page', false, `Loaded, but only ${text.text.length} readable characters. The site is probably built with JavaScript, which a simple reader cannot see.`);
    } else {
      say('Home page', true, `Loaded (${r.status}). ${text.text.length} readable characters, title "${text.title || 'none'}", ${links.length} links on the same site.`);
    }
    for (const link of links) found.set(link, undefined);
  } catch (error) {
    say('Home page', false, `Could not be reached: ${(error as Error).message}. Check the address.`);
  }

  // 2. robots.txt
  let robots = parseRobots('');
  try {
    const r = await fetchText(`${origin}/robots.txt`);
    if (r.ok) {
      robots = parseRobots(r.text);
      const everything = !robots.allowed('/');
      say('robots.txt', !everything, everything ? 'The site asks automatic readers to stay out of every page. Campusly respects that and will read nothing.' : `Found. Pages are allowed for Campusly. ${robots.sitemaps.length} sitemap(s) listed.`);
    } else {
      say('robots.txt', true, `Not found (${r.status}). That is fine: public pages are read politely.`);
    }
  } catch {
    say('robots.txt', true, 'Could not be fetched. Continuing with public pages only.');
  }

  // 3. Sitemaps
  let sitemapPages = 0;
  const maps = [...new Set([...robots.sitemaps, `${origin}/sitemap.xml`, `${origin}/wp-sitemap.xml`, `${origin}/sitemap_index.xml`])].slice(0, 4);
  for (const map of maps) {
    try {
      const r = await fetchText(map);
      if (!r.ok) continue;
      const parsed = parseSitemap(r.text);
      sitemapPages += parsed.pages.length;
      for (const p of parsed.pages) found.set(p, parsed.dates[p]);
      for (const child of parsed.sitemaps.slice(0, 2)) {
        try {
          const c = await fetchText(child);
          if (c.ok) {
            const cp = parseSitemap(c.text);
            sitemapPages += cp.pages.length;
            for (const p of cp.pages) found.set(p, cp.dates[p]);
          }
        } catch { /* ignore */ }
      }
    } catch { /* ignore */ }
  }
  say('Sitemap', sitemapPages > 0, sitemapPages > 0 ? `Found ${sitemapPages} pages listed in the sitemap.` : 'No sitemap found. Campusly falls back to links on the home page.');

  // 4. Feed
  for (const feedPath of ['/feed', '/rss.xml', '/atom.xml']) {
    try {
      const r = await fetchText(`${origin}${feedPath}`);
      if (r.ok && /<(rss|feed)/i.test(r.text)) {
        const items = parseFeed(r.text);
        for (const item of items) found.set(item.url, item.date);
        say('News feed', true, `Found ${feedPath} with ${items.length} items.`);
        break;
      }
    } catch { /* next */ }
  }

  // 5. One sample page
  const candidates = [...found.keys()].filter((u) => isCrawlable(u, host) && robots.allowed(new URL(u).pathname));
  const sample = candidates.find((u) => u.replace(/\/$/, '') !== origin);
  if (sample) {
    try {
      await sleep(PAGE_DELAY_MS);
      const r = await fetchText(sample);
      const t = htmlToText(r.text);
      say('Sample page', r.ok && t.text.length >= 120, r.ok ? `${sample} gave ${t.text.length} readable characters, title "${t.title || 'none'}"${t.published ? `, dated ${t.published.slice(0, 10)}` : ''}.` : `${sample} answered ${r.status}.`);
    } catch (error) {
      say('Sample page', false, `${sample} could not be read: ${(error as Error).message}`);
    }
  } else if (homeHtml) {
    say('Sample page', false, 'No pages were found to read. The home page has no usable links.');
  }

  say('Summary', candidates.length > 0, candidates.length > 0 ? `Campusly can see about ${candidates.length} page(s) to read.` : 'Campusly found no pages it is allowed to read.');
  try {
    const reader = await fetchViaReader(baseUrl);
    steps.push({ name: 'Page reader (backup method)', ok: reader.ok, detail: reader.ok ? `Worked: ${reader.text.length} characters read from the home page.` : `Did not work: ${reader.error}.` });
  } catch (error) {
    steps.push({ name: 'Page reader (backup method)', ok: false, detail: (error as Error).message });
  }
  return { steps, samples: candidates.slice(0, 10) };
}

/** Reads ONE public page the admin chose (for example the admissions page) and stores it. */
export async function addWebsitePage(db: Db, source: SourceRow, pageUrl: string): Promise<{ outcome: Outcome; title: string; characters: number }> {
  if (!source.base_url) throw new Error('Set the website address first.');
  const base = new URL(source.base_url);
  const target = new URL(pageUrl);
  target.hash = '';
  if (!isCrawlable(target.toString(), base.hostname)) throw new Error('That address is not on the official website, or is a login or file page.');
  const robots = await fetchText(`${base.origin}/robots.txt`).then((r) => (r.ok ? parseRobots(r.text) : parseRobots(''))).catch(() => parseRobots(''));
  if (!robots.allowed(target.pathname)) throw new Error('The website asks automatic readers not to read that page.');
  const parsed = await readPage(target.toString());
  const outcome = await storeDocument(db, source, { url: target.toString(), title: parsed.title, text: parsed.text, category: 'website', publishedAt: parsed.published });
  return { outcome, title: parsed.title, characters: parsed.text.length };
}

// ---------------------------------------------------------------- admin knowledge base
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveKnowledge(db: Db, source: SourceRow, input: { id?: string; title: string; text: string }): Promise<{ id: string; outcome: Outcome }> {
  const title = input.title.trim();
  const text = input.text.trim();
  if (title.length < 3 || title.length > 150) throw new Error('The title must be between 3 and 150 characters.');
  if (text.length < 20) throw new Error('Write a little more. The text must be at least 20 characters.');
  if (text.length > 30_000) throw new Error('That entry is too long. Keep it under 30,000 characters or split it in two.');
  const id = input.id && UUID.test(input.id) ? input.id : crypto.randomUUID();
  const outcome = await storeDocument(db, source, { url: `knowledge:${id}`, title, text, category: 'admin', publishedAt: null, metadata: { text } });
  return { id, outcome };
}

export async function listKnowledge(db: Db, source: SourceRow) {
  const { data, error } = await db.from('kb_documents').select('url,title,status,error,retrieved_at,metadata').eq('source_id', source.id).order('retrieved_at', { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []).map((d: { url: string; title: string; status: string; error: string | null; retrieved_at: string; metadata: { text?: string } | null }) => ({
    id: d.url.replace(/^knowledge:/, ''), title: d.title, text: d.metadata?.text ?? '', status: d.status, error: d.error, updated: d.retrieved_at,
  }));
}

export async function deleteKnowledge(db: Db, source: SourceRow, id: string): Promise<void> {
  if (!UUID.test(id)) throw new Error('Unknown entry.');
  const { error } = await db.from('kb_documents').delete().eq('source_id', source.id).eq('url', `knowledge:${id}`);
  if (error) throw new Error(error.message);
}
