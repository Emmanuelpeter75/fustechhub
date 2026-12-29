// supabase/functions/marketplace-products/index.ts (NEW)
// Public, read-only. Fetches the marketplace's public product list for the FUSTECHHub homepage.
// Cached for 10 minutes. If the marketplace is unavailable, it serves the last good copy, or an empty list.
const SOURCE_URL =
  Deno.env.get('MARKETPLACE_PRODUCTS_URL') ?? 'https://market.fustechhub.com.ng/api/public/products';
const CACHE_MS = 10 * 60 * 1000;
const MAX_PRODUCTS = 8;
const PRODUCT_TYPES = new Set(['physical', 'digital_file', 'ebook', 'course']);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

interface Product {
  id: string;
  title: string;
  type: string;
  price: number;
  image_url: string;
  url: string;
}

let cache: { at: number; products: Product[] } | null = null;

function isProduct(value: unknown): value is Product {
  const p = value as Record<string, unknown>;
  return (
    typeof p === 'object' &&
    p !== null &&
    typeof p.id === 'string' &&
    typeof p.title === 'string' &&
    typeof p.type === 'string' &&
    PRODUCT_TYPES.has(p.type) &&
    typeof p.price === 'number' &&
    typeof p.image_url === 'string' &&
    p.image_url.length > 0 &&
    typeof p.url === 'string' &&
    p.url.length > 0
  );
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function fetchProducts(): Promise<Product[] | null> {
  try {
    const res = await fetch(SOURCE_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const body = await res.json();
    if (!body || !Array.isArray(body.products)) return null;
    return body.products.filter(isProduct).slice(0, MAX_PRODUCTS);
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'GET') {
    return new Response('Method not allowed', { status: 405, headers: corsHeaders });
  }

  const now = Date.now();
  if (cache && now - cache.at < CACHE_MS) {
    return json({ products: cache.products });
  }

  const fresh = await fetchProducts();
  if (fresh) {
    cache = { at: now, products: fresh };
    return json({ products: fresh });
  }

  // Marketplace unavailable: serve the last good copy, or an empty list so the homepage shows its fallback.
  return json({ products: cache?.products ?? [] });
});
