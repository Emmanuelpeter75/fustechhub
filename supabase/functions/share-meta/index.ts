// supabase/functions/share-meta/index.ts (NEW)
// Public. Returns the title and description for link previews of an accommodation listing or a student profile.
// Used by the worker at /share/listing/<id> and /share/student/<id>.
//   Listing previews carry hasImage so the worker can show the first house photo (via share-image).
//   Student previews are text only.
//   Listing: only what the public listing page already shows (published listings only, via public_get_listing).
//   Student: name and campus, as chosen in Option B. Anonymous Mode students and incomplete profiles get a generic preview.
import { createClient } from 'npm:@supabase/supabase-js@2';

const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' };
const GENERIC_STUDENT = { title: 'Student profile on FUSTECHHub', description: 'Open this student profile on FUSTECHHub.' };

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const type = url.searchParams.get('type') ?? '';
  const id = url.searchParams.get('id') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('{}', { status: 400, headers });

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;

  if (type === 'listing') {
    // Same rules as the public listing page: unpublished or suspended-agent listings return nothing.
    const anon = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!);
    const { data } = await anon.rpc('public_get_listing', { p_id: id });
    if (!data || !data.title) return new Response('{}', { status: 404, headers });

    const price = Number(data.annual_price_naira);
    const priceText = Number.isFinite(price) && price > 0 ? ` · ₦${price.toLocaleString('en-NG')} a year` : '';
    const area = data.area ? ` in ${data.area}` : '';
    const hasImage = Array.isArray(data.image_keys) && data.image_keys.length > 0;
    return new Response(
      JSON.stringify({
        title: `Accommodation: ${clip(String(data.title), 90)}`,
        description: clip(`Accommodation listing on FUSTECHHub${area}${priceText}.`, 180),
        hasImage,
      }),
      { headers },
    );
  }

  if (type === 'student') {
    // Server key is needed to read profiles. Only the three fields below leave this function.
    const db = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data } = await db
      .from('profiles')
      .select('full_name, campus, anonymous_mode, status, profile_completed_at')
      .eq('id', id)
      .maybeSingle();

    if (!data || data.status !== 'active' || !data.profile_completed_at || data.anonymous_mode) {
      return new Response(JSON.stringify(GENERIC_STUDENT), { headers });
    }
    const name = clip(String(data.full_name ?? 'FUSTECHHub student'), 80);
    const campus = data.campus ? ` · ${data.campus}` : '';
    return new Response(
      JSON.stringify({
        title: `${name} on FUSTECHHub`,
        description: clip(`${name}'s student profile on FUSTECHHub${campus}.`, 180),
      }),
      { headers },
    );
  }

  return new Response('{}', { status: 400, headers });
});
