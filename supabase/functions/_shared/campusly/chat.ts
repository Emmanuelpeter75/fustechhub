// Conversational AI with automatic failover: Groq, then Gemini, then NVIDIA (the order comes from config.ts).
//
// Rules:
//  * Normally ONE provider answers each request.
//  * If a provider fails BEFORE it sends any text, the next provider is tried.
//  * Every provider is tried at most once per request. There are no retry loops.
//  * A provider that fails with a bad key, a missing model or a rate limit is skipped for a short
//    time (cool-down) so the next students do not wait for it.
//  * If a provider fails after it has started answering, the error is reported (text already
//    shown cannot be taken back) and the student can press Retry.

import { apiKeyConfigured, chatProviders, env, providerOrder, type ChatProviderConfig, type ProviderId } from './config.ts';
import { ProviderError, ensureOk, kindFromStatus, scrub, type FailureKind } from './http.ts';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  text: string;
  images?: { mime: string; base64: string }[];
  pdf?: { base64: string };
}

export interface ChatNeeds {
  vision: boolean;
  pdf: boolean;
}

export interface Attempt {
  provider: ProviderId;
  model: string;
  outcome: 'answered' | 'skipped_no_key' | 'skipped_capability' | 'skipped_cooldown' | FailureKind;
  detail?: string;
  ms?: number;
}

export type ChatEvent =
  | { type: 'provider'; id: ProviderId; label: string; model: string }
  | { type: 'delta'; text: string };

export class AllProvidersFailed extends Error {
  attempts: Attempt[];
  constructor(attempts: Attempt[]) {
    super('Every conversational provider failed or was unavailable.');
    this.name = 'AllProvidersFailed';
    this.attempts = attempts;
  }
}

// ---------------------------------------------------------------- cool-down (per running instance)
const cooldownUntil = new Map<string, number>();
const COOLDOWN_MS: Partial<Record<FailureKind, number>> = {
  auth: 5 * 60_000,
  unsupported: 5 * 60_000,
  no_key: 5 * 60_000,
  rate_limit: 60_000,
};

export function resetCooldowns(): void {
  cooldownUntil.clear();
}

// ---------------------------------------------------------------- server-sent events reader
async function* sseData(response: Response): AsyncGenerator<string> {
  if (!response.body) throw new ProviderError('stream', 'invalid_response', 'The provider sent no data.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).replace(/\r$/, '');
        buffer = buffer.slice(newline + 1);
        if (line.startsWith('data:')) yield line.slice(5).trim();
      }
    }
    const rest = buffer.trim();
    if (rest.startsWith('data:')) yield rest.slice(5).trim();
  } finally {
    reader.releaseLock();
  }
}

// ---------------------------------------------------------------- request builders
function openAiBody(cfg: ChatProviderConfig, messages: ChatMessage[]): Record<string, unknown> {
  return {
    model: cfg.model,
    stream: true,
    temperature: 0.3,
    max_tokens: 1500,
    ...cfg.extraBody,
    messages: messages.map((m) => {
      if (m.role === 'user' && m.images?.length) {
        return {
          role: 'user',
          content: [
            { type: 'text', text: m.text },
            ...m.images.map((img) => ({ type: 'image_url', image_url: { url: `data:${img.mime};base64,${img.base64}` } })),
          ],
        };
      }
      return { role: m.role, content: m.text };
    }),
  };
}

function geminiBody(cfg: ChatProviderConfig, messages: ChatMessage[]): Record<string, unknown> {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.text).join('\n\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [
        { text: m.text },
        ...(m.images ?? []).map((img) => ({ inlineData: { mimeType: img.mime, data: img.base64 } })),
        ...(m.pdf ? [{ inlineData: { mimeType: 'application/pdf', data: m.pdf.base64 } }] : []),
      ],
    }));
  const thinking = env('GEMINI_THINKING_LEVEL');
  return {
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    contents,
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 1500,
      ...(thinking ? { thinkingConfig: { thinkingLevel: thinking } } : {}),
    },
    ...cfg.extraBody,
  };
}

// ---------------------------------------------------------------- one provider, streaming
/** Streams text from a single provider. No failover here. Used by the failover loop and by the test module. */
export async function* streamFromProvider(cfg: ChatProviderConfig, messages: ChatMessage[]): AsyncGenerator<string> {
  const key = env(cfg.apiKeyEnv);
  if (!key) throw new ProviderError(cfg.label, 'no_key', `${cfg.apiKeyEnv} is not set.`);

  const controller = new AbortController();
  let firstTokenTimer: ReturnType<typeof setTimeout> | undefined = setTimeout(() => controller.abort('first-token'), cfg.firstTokenTimeoutMs);
  const totalTimer = setTimeout(() => controller.abort('total'), cfg.totalTimeoutMs);
  const timeoutError = () =>
    new ProviderError(cfg.label, 'timeout', `${cfg.label} was too slow to answer.`);

  try {
    const isGemini = cfg.protocol === 'gemini';
    const url = isGemini
      ? `${cfg.endpoint.replace(/\/$/, '')}/models/${cfg.model}:streamGenerateContent?alt=sse`
      : `${cfg.endpoint.replace(/\/$/, '')}/chat/completions`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (isGemini) headers['x-goog-api-key'] = key;
    else headers.Authorization = `Bearer ${key}`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(isGemini ? geminiBody(cfg, messages) : openAiBody(cfg, messages)),
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) throw timeoutError();
      throw new ProviderError(cfg.label, 'network', `${cfg.label} could not be reached: ${scrub(String((error as Error)?.message ?? error))}`);
    }
    await ensureOk(cfg.label, response);

    let gotText = false;
    try {
      for await (const payload of sseData(response)) {
        if (!payload || payload === '[DONE]') continue;
        let json: Record<string, unknown>;
        try {
          json = JSON.parse(payload);
        } catch {
          continue;
        }
        const err = json.error as { message?: string; code?: number | string } | undefined;
        if (err) {
          const code = typeof err.code === 'number' ? err.code : 500;
          throw new ProviderError(cfg.label, kindFromStatus(code), scrub(String(err.message ?? 'Provider error.')), code);
        }
        const text = isGemini ? geminiText(json) : openAiText(json);
        if (!text) continue;
        if (!gotText) {
          gotText = true;
          if (firstTokenTimer) clearTimeout(firstTokenTimer);
          firstTokenTimer = undefined;
        }
        yield text;
      }
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (controller.signal.aborted) throw timeoutError();
      throw new ProviderError(cfg.label, 'network', `${cfg.label} stopped sending data.`);
    }
    if (!gotText) throw new ProviderError(cfg.label, 'invalid_response', `${cfg.label} returned an empty answer.`);
  } finally {
    if (firstTokenTimer) clearTimeout(firstTokenTimer);
    clearTimeout(totalTimer);
    controller.abort('done');
  }
}

function openAiText(json: Record<string, unknown>): string {
  const choices = json.choices as { delta?: { content?: unknown } }[] | undefined;
  const content = choices?.[0]?.delta?.content;
  return typeof content === 'string' ? content : '';
}

function geminiText(json: Record<string, unknown>): string {
  const candidates = json.candidates as { content?: { parts?: { text?: string; thought?: boolean }[] } }[] | undefined;
  const parts = candidates?.[0]?.content?.parts ?? [];
  return parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
}

// ---------------------------------------------------------------- failover
export interface StreamOptions {
  /** Override the priority order (used by tests). */
  order?: ProviderId[];
  /** Called with every attempt so the caller can log a safe summary. */
  onAttempt?: (attempt: Attempt) => void;
}

export async function* streamChat(
  messages: ChatMessage[],
  needs: ChatNeeds,
  options: StreamOptions = {},
): AsyncGenerator<ChatEvent> {
  const providers = chatProviders();
  const attempts: Attempt[] = [];
  const note = (a: Attempt) => {
    attempts.push(a);
    options.onAttempt?.(a);
  };

  // Decide who is eligible.
  const eligible: ChatProviderConfig[] = [];
  for (const id of options.order ?? providerOrder()) {
    const cfg = providers[id];
    if (!apiKeyConfigured(cfg.apiKeyEnv)) {
      note({ provider: id, model: cfg.model, outcome: 'skipped_no_key' });
      continue;
    }
    if ((needs.vision && !cfg.capabilities.vision) || (needs.pdf && !cfg.capabilities.pdf)) {
      note({ provider: id, model: cfg.model, outcome: 'skipped_capability' });
      continue;
    }
    eligible.push(cfg);
  }

  // Put providers that are cooling down last, so a healthy provider is tried first.
  const now = Date.now();
  const ready = eligible.filter((c) => (cooldownUntil.get(c.id) ?? 0) <= now);
  const cooling = eligible.filter((c) => (cooldownUntil.get(c.id) ?? 0) > now);
  const queue = [...ready, ...cooling];
  for (const c of cooling) note({ provider: c.id, model: c.model, outcome: 'skipped_cooldown' });

  for (const cfg of queue) {
    const started = Date.now();
    const stream = streamFromProvider(cfg, messages);
    let first: IteratorResult<string>;
    try {
      first = await stream.next();
    } catch (error) {
      const kind: FailureKind = error instanceof ProviderError ? error.kind : 'server';
      const wait = COOLDOWN_MS[kind];
      if (wait) cooldownUntil.set(cfg.id, Date.now() + wait);
      note({ provider: cfg.id, model: cfg.model, outcome: kind, detail: scrub(String((error as Error)?.message ?? error)), ms: Date.now() - started });
      continue;
    }
    if (first.done) {
      note({ provider: cfg.id, model: cfg.model, outcome: 'invalid_response', detail: 'Empty answer.', ms: Date.now() - started });
      continue;
    }

    cooldownUntil.delete(cfg.id);
    note({ provider: cfg.id, model: cfg.model, outcome: 'answered', ms: Date.now() - started });
    yield { type: 'provider', id: cfg.id, label: cfg.label, model: cfg.model };
    yield { type: 'delta', text: first.value };
    // From here on the answer has started. An error is passed up, never retried elsewhere.
    for await (const text of stream) yield { type: 'delta', text };
    return;
  }

  throw new AllProvidersFailed(attempts);
}

/** Collects a whole answer. Used by tests and the admin test page. */
export async function collectFromProvider(cfg: ChatProviderConfig, messages: ChatMessage[]): Promise<string> {
  let out = '';
  for await (const part of streamFromProvider(cfg, messages)) out += part;
  return out;
}
