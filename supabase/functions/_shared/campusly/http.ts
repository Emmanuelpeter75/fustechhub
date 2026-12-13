// Small network helpers shared by the Campusly modules.

export type FailureKind = 'auth' | 'rate_limit' | 'timeout' | 'server' | 'unsupported' | 'bad_request' | 'network' | 'no_key' | 'invalid_response';

/** A provider problem that qualifies for trying the next provider. */
export class ProviderError extends Error {
  provider: string;
  kind: FailureKind;
  status?: number;
  constructor(provider: string, kind: FailureKind, message: string, status?: number) {
    super(message);
    this.name = 'ProviderError';
    this.provider = provider;
    this.kind = kind;
    this.status = status;
  }
}

export function kindFromStatus(status: number): FailureKind {
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'rate_limit';
  if (status === 404 || status === 410) return 'unsupported';
  if (status === 408 || status === 504) return 'timeout';
  if (status >= 500) return 'server';
  return 'bad_request';
}

/** Removes anything that looks like a secret before text is logged or shown. */
export function scrub(text: string): string {
  return text
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{8,}/gi, '$1[hidden]')
    .replace(/(nvapi-|gsk_|AIza)[A-Za-z0-9._-]{8,}/g, '[hidden]')
    .replace(/(key=)[^&\s"']+/gi, '$1[hidden]')
    .slice(0, 400);
}

/** fetch with a time limit. */
export async function fetchWithTimeout(
  provider: string,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') {
      throw new ProviderError(provider, 'timeout', `${provider} did not answer within ${Math.round(timeoutMs / 1000)} seconds.`);
    }
    throw new ProviderError(provider, 'network', `${provider} could not be reached: ${scrub(String((error as Error)?.message ?? error))}`);
  } finally {
    clearTimeout(timer);
  }
}

/** Throws a ProviderError for any non-2xx response. The body is trimmed and scrubbed. */
export async function ensureOk(provider: string, response: Response): Promise<void> {
  if (response.ok) return;
  let detail = '';
  try {
    detail = scrub(await response.text());
  } catch {
    /* ignore */
  }
  throw new ProviderError(provider, kindFromStatus(response.status), `${provider} answered ${response.status}. ${detail}`, response.status);
}
