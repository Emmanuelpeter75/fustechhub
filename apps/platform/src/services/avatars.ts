// apps/platform/src/services/avatars.ts (replace)
import { supabase } from '@fustechhub/shared';

// Server links last 60 minutes. We reuse each one for 50 minutes.
const REUSE_WINDOW_MS = 50 * 60 * 1000;

interface CachedLink {
  url: string;
  expiresAt: number;
}

// Links already signed, keyed by storage key. Reusing the same URL lets the browser reuse the image.
const cache = new Map<string, CachedLink>();

// Requests still waiting for the server, so one photo is never signed twice at the same time.
const inFlight = new Map<string, Promise<string | null>>();

// Links belong to the account that requested them. Forget them when the account changes.
let generation = 0;

supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
    generation += 1;
    cache.clear();
    inFlight.clear();
  }
});

async function requestSignedLinks(keys: string[]): Promise<Record<string, string>> {
  try {
    const { data, error } = await supabase.functions.invoke<{ urls: Record<string, string> }>(
      'media-read-urls',
      { body: { keys } },
    );

    if (error || !data) return {};
    return data.urls ?? {};
  } catch {
    // A failed photo request should not break the page. Callers fall back to a placeholder.
    return {};
  }
}

/**
 * Returns signed read links for storage keys the caller can see.
 * Keys the caller cannot see are left out. Returns {} on failure.
 */
export async function getAvatarUrls(keys: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(keys.filter((key) => key.length > 0))];
  const result: Record<string, string> = {};
  const missing: string[] = [];
  const waiting: Promise<readonly [string, string | null]>[] = [];
  const now = Date.now();

  for (const key of unique) {
    const cached = cache.get(key);
    if (cached && cached.expiresAt > now) {
      result[key] = cached.url;
      continue;
    }
    if (cached) cache.delete(key);

    const pending = inFlight.get(key);
    if (pending) {
      waiting.push(pending.then((url) => [key, url] as const));
    } else {
      missing.push(key);
    }
  }

  if (missing.length > 0) {
    const requestGeneration = generation;

    const batch = requestSignedLinks(missing).then((urls) => {
      // Only keep links if the account has not changed while the request was in progress.
      if (requestGeneration === generation) {
        const expiresAt = Date.now() + REUSE_WINDOW_MS;
        for (const key of missing) {
          const url = urls[key];
          if (url) cache.set(key, { url, expiresAt });
        }
      }
      return urls;
    });

    for (const key of missing) {
      const pending = batch
        .then((urls) => urls[key] ?? null)
        .finally(() => {
          inFlight.delete(key);
        });

      inFlight.set(key, pending);
      waiting.push(pending.then((url) => [key, url] as const));
    }
  }

  const settled = await Promise.all(waiting);
  for (const [key, url] of settled) {
    if (url) result[key] = url;
  }

  return result;
}

/** Same signed links, for any media key (update covers, accommodation photos, avatars). */
export const getMediaUrls = getAvatarUrls;
