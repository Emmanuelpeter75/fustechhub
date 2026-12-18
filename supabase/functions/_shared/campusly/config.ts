// ============================================================================
// Campusly AI: the ONE place that decides which AI services are used.
//
// The chat function, the ingestion function, the admin test function and the
// command-line test script all import this file. Change a model ID, endpoint,
// timeout or priority here (or with the environment variables noted below) and
// every part of Campusly picks it up. There is no second copy of this config.
//
// API keys are never written here. Only the NAMES of the environment variables
// are. The values live in Supabase secrets (deployed) or supabase/functions/.env (local).
// ============================================================================

export type ProviderId = 'groq' | 'gemini' | 'nvidia';

export interface ChatProviderConfig {
  id: ProviderId;
  label: string;
  /** 'openai' = OpenAI-style /chat/completions. 'gemini' = Google generateContent. */
  protocol: 'openai' | 'gemini';
  /** Base address. Gemini adds /models/<model>:streamGenerateContent. OpenAI-style adds /chat/completions. */
  endpoint: string;
  model: string;
  apiKeyEnv: string;
  /** Time allowed to receive the first piece of the answer. */
  firstTokenTimeoutMs: number;
  /** Time allowed for the whole answer. */
  totalTimeoutMs: number;
  capabilities: {
    /** Can read pictures. */
    vision: boolean;
    /** Can read a PDF sent directly. */
    pdf: boolean;
    tools: boolean;
    streaming: boolean;
  };
  /** Extra fields added to the request body. */
  extraBody: Record<string, unknown>;
}

export interface NvidiaModelConfig {
  label: string;
  model: string;
  endpoint: string;
  apiKeyEnv: string;
  timeoutMs: number;
}

export interface EmbedConfig extends NvidiaModelConfig {
  /** Length of every stored vector. Must match vector(N) in the database. */
  dimensions: number;
}

/** Reads an environment variable on Deno (deployed) and Node (tests, scripts). */
export function env(name: string): string | undefined {
  const g = globalThis as unknown as {
    Deno?: { env: { get(n: string): string | undefined } };
    process?: { env: Record<string, string | undefined> };
  };
  const value = g.Deno ? g.Deno.env.get(name) : g.process?.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

function num(name: string, fallback: number): number {
  const n = Number(env(name));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// ---------------------------------------------------------------- conversational providers
// Models were checked against the providers' public documentation in December 2026:
//  * Groq: llama-3.3-70b-versatile and llama-4-scout were retired in 2026. openai/gpt-oss-120b is the
//    listed production model (131K context, tool calling). It reads text only, so pictures go to the next provider.
//  * Gemini: gemini-3.5-flash is generally available (stable), reads images and PDFs, 1M context.
//  * NVIDIA: the exact model requested, OpenAI-compatible, reads images.
export function chatProviders(): Record<ProviderId, ChatProviderConfig> {
  return {
    groq: {
      id: 'groq',
      label: 'Groq',
      protocol: 'openai',
      endpoint: env('GROQ_ENDPOINT') ?? 'https://api.groq.com/openai/v1',
      model: env('GROQ_MODEL') ?? 'openai/gpt-oss-120b',
      apiKeyEnv: 'GROQ_API_KEY',
      firstTokenTimeoutMs: num('GROQ_FIRST_TOKEN_TIMEOUT_MS', 12_000),
      totalTimeoutMs: num('GROQ_TOTAL_TIMEOUT_MS', 60_000),
      capabilities: { vision: false, pdf: false, tools: true, streaming: true },
      extraBody: { reasoning_effort: 'low' },
    },
    gemini: {
      id: 'gemini',
      label: 'Google Gemini',
      protocol: 'gemini',
      endpoint: env('GEMINI_ENDPOINT') ?? 'https://generativelanguage.googleapis.com/v1beta',
      model: env('GEMINI_MODEL') ?? 'gemini-3.5-flash',
      apiKeyEnv: 'GEMINI_API_KEY',
      firstTokenTimeoutMs: num('GEMINI_FIRST_TOKEN_TIMEOUT_MS', 20_000),
      totalTimeoutMs: num('GEMINI_TOTAL_TIMEOUT_MS', 75_000),
      capabilities: { vision: true, pdf: true, tools: true, streaming: true },
      extraBody: {},
    },
    nvidia: {
      id: 'nvidia',
      label: 'NVIDIA Nemotron Super VL',
      protocol: 'openai',
      endpoint: env('NVIDIA_CHAT_ENDPOINT') ?? 'https://integrate.api.nvidia.com/v1',
      model: env('NVIDIA_CHAT_MODEL') ?? 'nvidia/nemotron-3.5-super-vl-120b-a12b',
      apiKeyEnv: 'NVIDIA_API_KEY',
      firstTokenTimeoutMs: num('NVIDIA_FIRST_TOKEN_TIMEOUT_MS', 30_000),
      totalTimeoutMs: num('NVIDIA_TOTAL_TIMEOUT_MS', 90_000),
      capabilities: { vision: true, pdf: false, tools: true, streaming: true },
      // Reasoning is switched off so students get a quick answer (documented chat_template_kwargs option).
      extraBody: { chat_template_kwargs: { enable_thinking: false } },
    },
  };
}

/** Priority order. Change with CAMPUSLY_PROVIDER_ORDER, e.g. "gemini,groq,nvidia". */
export function providerOrder(): ProviderId[] {
  const wanted = (env('CAMPUSLY_PROVIDER_ORDER') ?? 'groq,gemini,nvidia')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ProviderId => s === 'groq' || s === 'gemini' || s === 'nvidia');
  const unique = [...new Set(wanted)];
  return unique.length > 0 ? unique : ['groq', 'gemini', 'nvidia'];
}

// ---------------------------------------------------------------- NVIDIA knowledge models
// One NVIDIA_API_KEY works for all four NVIDIA endpoints (chat above, plus these three).
export const EMBED_DIMENSIONS = num('EMBED_DIMENSIONS', 1024);

export function embedModel(): EmbedConfig {
  return {
    label: 'Nemotron Embed 8B',
    model: env('NVIDIA_EMBED_MODEL') ?? 'nvidia/nemotron-3.5-embed-8b',
    endpoint: env('NVIDIA_EMBED_ENDPOINT') ?? 'https://integrate.api.nvidia.com/v1/embeddings',
    apiKeyEnv: 'NVIDIA_API_KEY',
    timeoutMs: num('NVIDIA_EMBED_TIMEOUT_MS', 30_000),
    dimensions: EMBED_DIMENSIONS,
  };
}

export function rerankModel(): NvidiaModelConfig {
  return {
    label: 'Nemotron Rerank 8B',
    model: env('NVIDIA_RERANK_MODEL') ?? 'nvidia/nemotron-3.5-rerank-8b',
    endpoint:
      env('NVIDIA_RERANK_ENDPOINT') ??
      'https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-8b/reranking',
    apiKeyEnv: 'NVIDIA_API_KEY',
    // Measured response times for this model were 0.4 to 4.7 seconds in public reports.
    timeoutMs: num('NVIDIA_RERANK_TIMEOUT_MS', 12_000),
  };
}

export function parseModel(): NvidiaModelConfig {
  return {
    label: 'Nemotron Parse',
    model: env('NVIDIA_PARSE_MODEL') ?? 'nvidia/nemotron-3.5-parse',
    endpoint:
      env('NVIDIA_PARSE_ENDPOINT') ?? 'https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse',
    apiKeyEnv: 'NVIDIA_API_KEY',
    timeoutMs: num('NVIDIA_PARSE_TIMEOUT_MS', 60_000),
  };
}

// ---------------------------------------------------------------- behaviour knobs
export const RAG = {
  /** Passages fetched from the database before reranking. */
  candidates: num('CAMPUSLY_RAG_CANDIDATES', 20),
  /** Passages given to the answering model after reranking. */
  contextPassages: num('CAMPUSLY_RAG_CONTEXT', 6),
  /** Vector matches below this similarity are ignored. */
  minSimilarity: Number(env('CAMPUSLY_RAG_MIN_SIMILARITY') ?? '0.12'),
  /** Longest passage text sent to the model. */
  maxPassageChars: 1800,
};

export const LIMITS = {
  maxMessageChars: 2000,
  maxHistoryTurns: 8,
  maxImageBytes: 4 * 1024 * 1024,
  maxPdfBytes: 4 * 1024 * 1024,
  perMinute: num('CAMPUSLY_RATE_PER_MINUTE', 12),
  perDay: num('CAMPUSLY_RATE_PER_DAY', 10),
};

export function apiKeyConfigured(apiKeyEnv: string): boolean {
  return Boolean(env(apiKeyEnv));
}

/** For the test report: shows only that a key exists and its length, never the key. */
export function describeKey(apiKeyEnv: string): string {
  const key = env(apiKeyEnv);
  return key ? `configured (${key.length} characters)` : 'NOT configured';
}