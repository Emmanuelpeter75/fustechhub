// Admin-controlled Campusly settings. Stored in public.campusly_settings (backend access only).

export interface CampuslySettings {
  enabled: boolean;
  maintenance_message: string;
  daily_limit: number;
  max_upload_mb: number;
  /** Lets Campusly check trusted web sources when its own knowledge is not enough. */
  live_search: boolean;
}

export const DEFAULT_SETTINGS: CampuslySettings = {
  enabled: true,
  maintenance_message: 'Campusly AI is temporarily unavailable while we make improvements. Please check back soon.',
  daily_limit: 10,
  max_upload_mb: 4,
  live_search: true,
};

// deno-lint-ignore no-explicit-any
type Db = any;

/** Reads the settings. If the table is missing or unreadable the defaults are used, so chat keeps working. */
export async function loadSettings(db: Db): Promise<CampuslySettings> {
  try {
    const { data, error } = await db.from('campusly_settings').select('*').eq('id', true).maybeSingle();
    if (error || !data) return DEFAULT_SETTINGS;
    return {
      enabled: data.enabled !== false,
      maintenance_message: typeof data.maintenance_message === 'string' && data.maintenance_message.trim() ? data.maintenance_message : DEFAULT_SETTINGS.maintenance_message,
      daily_limit: Number.isInteger(data.daily_limit) ? data.daily_limit : DEFAULT_SETTINGS.daily_limit,
      max_upload_mb: Number.isInteger(data.max_upload_mb) ? data.max_upload_mb : DEFAULT_SETTINGS.max_upload_mb,
      live_search: data.live_search !== false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Checks values sent from the admin page. Returns the clean settings or a message for the admin. */
export function validateSettings(input: unknown): { ok: true; value: CampuslySettings } | { ok: false; error: string } {
  const i = (input ?? {}) as Record<string, unknown>;
  if (typeof i.enabled !== 'boolean') return { ok: false, error: 'Choose whether Campusly AI is on or off.' };
  const message = typeof i.maintenance_message === 'string' ? i.maintenance_message.trim() : '';
  if (message.length < 1 || message.length > 300) return { ok: false, error: 'The maintenance message must be between 1 and 300 characters.' };
  const limit = Number(i.daily_limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) return { ok: false, error: 'The daily limit must be a whole number from 1 to 500.' };
  const upload = Number(i.max_upload_mb);
  if (!Number.isInteger(upload) || upload < 1 || upload > 10) return { ok: false, error: 'The maximum upload must be a whole number from 1 to 10 MB.' };
  if (i.live_search !== undefined && typeof i.live_search !== 'boolean') return { ok: false, error: 'Choose whether live web search is on or off.' };
  return { ok: true, value: { enabled: i.enabled, maintenance_message: message, daily_limit: limit, max_upload_mb: upload, live_search: i.live_search !== false } };
}
