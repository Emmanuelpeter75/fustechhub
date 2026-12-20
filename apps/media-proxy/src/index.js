// apps/media-proxy/src/index.js (NEW)
// Serves private media from Backblaze B2 through Cloudflare, so downloads are free under the Bandwidth Alliance.
//
// GET https://media.enovoxtech.com/<key>?exp=<unix seconds>&sig=<hex>
//   - sig = HMAC-SHA256(MEDIA_SIGNING_SECRET, "<key>\n<exp>"), made by the Supabase functions (_shared/storage.ts).
//   - The signature is checked on EVERY request, before the cache is read, so only signed links get a photo.
//   - Cached photos are keyed by the file path (not the signature), so repeat views come from Cloudflare's cache.
//
// Secrets (set with `wrangler secret put`): MEDIA_SIGNING_SECRET, B2_KEY_ID, B2_APPLICATION_KEY,
//   B2_S3_ENDPOINT, B2_REGION, B2_BUCKET_NAME.
import { AwsClient } from 'aws4fetch';

// Same prefixes the media-read-urls function allows.
const ALLOWED_PREFIXES = ['avatars/', 'updates/', 'accommodation/'];
const encoder = new TextEncoder();

function notFound() {
  return new Response('Not found', { status: 404 });
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

// Compares two strings without stopping early, so timing does not reveal the signature.
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

    const url = new URL(request.url);
    let key;
    try {
      key = decodeURIComponent(url.pathname.slice(1));
    } catch {
      return notFound();
    }

    if (!key || key.includes('..') || !ALLOWED_PREFIXES.some((p) => key.startsWith(p))) return notFound();

    const exp = Number(url.searchParams.get('exp'));
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return notFound();

    const signature = url.searchParams.get('sig') ?? '';
    const expected = await hmacHex(env.MEDIA_SIGNING_SECRET, `${key}\n${exp}`);
    if (!sameText(signature, expected)) return notFound();

    // Cache by file path. The signature is already checked above, so the cache only holds bytes.
    const cacheKey = new Request(`${url.origin}/${key}`, { method: 'GET' });
    const cache = caches.default;
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    // Ask B2 for the file with a short-lived signed link. The file never leaves B2 unsigned.
    const aws = new AwsClient({
      accessKeyId: env.B2_KEY_ID,
      secretAccessKey: env.B2_APPLICATION_KEY,
      service: 's3',
      region: env.B2_REGION,
    });
    const b2Url = new URL(`${env.B2_S3_ENDPOINT.replace(/\/$/, '')}/${env.B2_BUCKET_NAME}/${key}`);
    b2Url.searchParams.set('X-Amz-Expires', '300');
    const signed = await aws.sign(b2Url, { method: 'GET', aws: { signQuery: true } });

    const upstream = await fetch(signed.url);
    if (!upstream.ok || !upstream.body) return notFound();

    const response = new Response(upstream.body, {
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') ?? 'image/jpeg',
        'Cache-Control': 'public, max-age=604800',
      },
    });

    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  },
};
