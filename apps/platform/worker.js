// apps/platform/worker.js (UPDATED)
// Runs only for /share/* paths. Each returns a small page with link-preview tags for WhatsApp and other
// chat or social apps, then sends real visitors to the normal page in the app.
//   /share/u/<id>        update        -> /updates?open=<id>     (preview: title, text, cover image)
//   /share/listing/<id>  accommodation -> /accommodation/<id>    (preview: title, text, first house photo or default image)
//   /share/student/<id>  student       -> /students/<id>         (preview: name and campus, text only)
// Everything else is the normal app.
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ROUTES = [
  { pattern: /^\/share\/u\/([0-9a-f-]{36})\/?$/i, kind: 'update', target: (origin, id) => `${origin}/updates?open=${id}`, fallback: '/updates' },
  { pattern: /^\/share\/listing\/([0-9a-f-]{36})\/?$/i, kind: 'listing', target: (origin, id) => `${origin}/accommodation/${id}`, fallback: '/accommodation' },
  { pattern: /^\/share\/student\/([0-9a-f-]{36})\/?$/i, kind: 'student', target: (origin, id) => `${origin}/students/${id}`, fallback: '/find-students' },
];

function page({ url, target, meta, image, card }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(meta.title)} | FUSTECHHub</title>
<meta property="og:type" content="article"><meta property="og:site_name" content="FUSTECHHub">
<meta property="og:title" content="${esc(meta.title)}"><meta property="og:description" content="${esc(meta.description || 'Open this on FUSTECHHub.')}">
<meta property="og:url" content="${esc(url.href)}"><meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="${card}"><meta name="twitter:title" content="${esc(meta.title)}"><meta name="twitter:description" content="${esc(meta.description || '')}"><meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0;url=${esc(target)}"></head>
<body><p><a href="${esc(target)}">Open on FUSTECHHub</a></p><script>location.replace(${JSON.stringify(target)});</script></body></html>`;
}

// Checks that the preview image really loads (following redirects) before the page points to it.
async function imageLoads(src) {
  try {
    const res = await fetch(src, { redirect: 'follow' });
    const type = res.headers.get('content-type') || '';
    res.body?.cancel();
    return res.ok && type.startsWith('image/');
  } catch {
    return false;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const route = ROUTES.find((r) => r.pattern.test(url.pathname));
    if (!route) return env.ASSETS.fetch(request);

    const id = url.pathname.match(route.pattern)[1];
    const target = route.target(url.origin, id);
    const fallback = `${url.origin}${route.fallback}`;

    // Helper functions on Supabase return the preview text (and, for updates, whether a cover image exists).
    const metaUrl =
      route.kind === 'update'
        ? `${env.SUPABASE_URL}/functions/v1/share-update?id=${id}`
        : `${env.SUPABASE_URL}/functions/v1/share-meta?type=${route.kind}&id=${id}`;

    let meta = null;
    try {
      const res = await fetch(metaUrl);
      if (res.ok) meta = await res.json();
    } catch {
      /* fall through to a plain redirect */
    }

    if (!meta || !meta.title) {
      return Response.redirect(fallback, 302);
    }

    // Updates use their cover, listings their first photo. Students and anything without an image use the default.
    // The image is only used if it actually loads. If it fails, the default image is used instead.
    const wantsImage = (route.kind === 'update' || route.kind === 'listing') && meta.hasImage;
    const imageParams = route.kind === 'listing' ? `type=listing&id=${id}` : `id=${id}`;
    const imageSrc = wantsImage ? `${env.SUPABASE_URL}/functions/v1/share-image?${imageParams}` : null;
    const hasImage = imageSrc ? await imageLoads(imageSrc) : false;
    const image = hasImage ? imageSrc : `${url.origin}/og-image.png`;
    const card = hasImage ? 'summary_large_image' : 'summary';

    return new Response(page({ url, target, meta: route.kind === 'update' ? { ...meta, description: meta.description || 'Read this update on FUSTECHHub.' } : meta, image, card }), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    });
  },
};