// apps/platform/worker.js (NEW) - sits next to wrangler.jsonc.
// Only /share/u/<id> runs here. It returns a small page with link-preview tags for chat apps and
// social sites, and sends real visitors straight to the update. Everything else is the normal app.
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/share\/u\/([0-9a-f-]{36})\/?$/i);
    if (!match) return env.ASSETS.fetch(request);

    const id = match[1];
    const target = `${url.origin}/updates?open=${id}`;
    let meta = null;
    try {
      const res = await fetch(`${env.SUPABASE_URL}/functions/v1/share-update?id=${id}`);
      if (res.ok) meta = await res.json();
    } catch {
      /* fall through to a plain redirect */
    }
    if (!meta || !meta.title) return Response.redirect(`${url.origin}/updates`, 302);

    const image = meta.hasImage ? `${env.SUPABASE_URL}/functions/v1/share-image?id=${id}` : `${url.origin}/og-image.png`;
    const card = meta.hasImage ? 'summary_large_image' : 'summary';
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(meta.title)} | FUSTECHHub</title>
<meta property="og:type" content="article"><meta property="og:site_name" content="FUSTECHHub">
<meta property="og:title" content="${esc(meta.title)}"><meta property="og:description" content="${esc(meta.description || 'Read this update on FUSTECHHub.')}">
<meta property="og:url" content="${esc(url.href)}"><meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="${card}"><meta name="twitter:title" content="${esc(meta.title)}"><meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0;url=${esc(target)}"></head>
<body><p><a href="${esc(target)}">Open this update on FUSTECHHub</a></p><script>location.replace(${JSON.stringify(target)});</script></body></html>`;

    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  },
};
