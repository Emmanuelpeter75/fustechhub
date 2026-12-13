// NVIDIA knowledge models: embeddings, reranking and document parsing.
// One NVIDIA_API_KEY is used for all of them (and for the Nemotron chat model).

import { embedModel, env, parseModel, rerankModel, type NvidiaModelConfig } from './config.ts';
import { ProviderError, ensureOk, fetchWithTimeout } from './http.ts';

function authHeader(cfg: NvidiaModelConfig): Record<string, string> {
  const key = env(cfg.apiKeyEnv);
  if (!key) throw new ProviderError(cfg.label, 'no_key', `${cfg.apiKeyEnv} is not set.`);
  return { Authorization: `Bearer ${key}` };
}

// ---------------------------------------------------------------- embeddings
// Request format (NVIDIA API reference, nemotron-3.5-embed-8b-infer):
//   POST https://integrate.api.nvidia.com/v1/embeddings
//   { model, input: string | string[], input_type: "passage" | "query", encoding_format: "float",
//     dimensions: 1..4096 (native 4096, shortened vectors are re-normalised), truncate: "END" }
// "passage" is for text being stored. "query" is for the student's question. Mixing them up
// causes large drops in retrieval quality, so callers choose the type explicitly.
export async function embed(texts: string[], inputType: 'passage' | 'query'): Promise<number[][]> {
  const cfg = embedModel();
  if (texts.length === 0) return [];
  const out: number[][] = [];
  const BATCH = 16;

  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH);
    const response = await fetchWithTimeout(
      cfg.label,
      cfg.endpoint,
      {
        method: 'POST',
        headers: { ...authHeader(cfg), 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          model: cfg.model,
          input: batch,
          input_type: inputType,
          encoding_format: 'float',
          dimensions: cfg.dimensions,
          truncate: 'END',
        }),
      },
      cfg.timeoutMs,
    );
    await ensureOk(cfg.label, response);
    const json = (await response.json()) as { data?: { index?: number; embedding?: number[] }[] };
    const rows = [...(json.data ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    if (rows.length !== batch.length) {
      throw new ProviderError(cfg.label, 'invalid_response', `Expected ${batch.length} embeddings but received ${rows.length}.`);
    }
    for (const row of rows) {
      const vector = row.embedding;
      if (!Array.isArray(vector) || vector.length !== cfg.dimensions) {
        throw new ProviderError(
          cfg.label,
          'invalid_response',
          `The embedding has ${Array.isArray(vector) ? vector.length : 'no'} numbers but the database expects ${cfg.dimensions}. ` +
            `Change EMBED_DIMENSIONS and the vector(N) column together.`,
        );
      }
      out.push(vector);
    }
  }
  return out;
}

// ---------------------------------------------------------------- reranking
// Request format (same shape NVIDIA uses for its other hosted rerankers; the public reports for this
// model say it takes the same request and response):
//   POST https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-8b/reranking
//   { model, query: { text }, passages: [{ text }], truncate: "END" }
//   -> { rankings: [{ index, logit }] }   (logit is a raw score; higher = more relevant; can be negative)
export interface Ranked {
  index: number;
  score: number;
}

export async function rerank(query: string, passages: string[]): Promise<Ranked[]> {
  const cfg = rerankModel();
  if (passages.length === 0) return [];
  const response = await fetchWithTimeout(
    cfg.label,
    cfg.endpoint,
    {
      method: 'POST',
      headers: { ...authHeader(cfg), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        model: cfg.model,
        query: { text: query },
        passages: passages.map((text) => ({ text })),
        truncate: 'END',
      }),
    },
    cfg.timeoutMs,
  );
  await ensureOk(cfg.label, response);
  const json = (await response.json()) as { rankings?: { index?: number; logit?: number; score?: number }[] };
  if (!Array.isArray(json.rankings)) {
    throw new ProviderError(cfg.label, 'invalid_response', 'The reranker returned no "rankings" list.');
  }
  const ranked = json.rankings
    .filter((r) => typeof r.index === 'number' && r.index >= 0 && r.index < passages.length)
    .map((r) => ({ index: r.index as number, score: Number(r.logit ?? r.score) }))
    .filter((r) => Number.isFinite(r.score));
  if (ranked.length === 0) throw new ProviderError(cfg.label, 'invalid_response', 'The reranker returned no usable scores.');
  return ranked.sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------- document parsing
// Request format (NVIDIA API reference, nemotron-3.5-parse): multipart form with ONE page image
// (PNG or JPEG) in the field "document". The response format is not documented on the public page,
// so the text is pulled out defensively and the raw keys are reported to the test page.
export interface ParsedPage {
  text: string;
  rawKeys: string[];
}

export async function parseDocumentImage(bytes: Uint8Array, mime: 'image/png' | 'image/jpeg'): Promise<ParsedPage> {
  const cfg = parseModel();
  const form = new FormData();
  form.append('document', new Blob([bytes], { type: mime }), mime === 'image/png' ? 'page.png' : 'page.jpg');
  const response = await fetchWithTimeout(
    cfg.label,
    cfg.endpoint,
    { method: 'POST', headers: { ...authHeader(cfg), Accept: 'application/json' }, body: form },
    cfg.timeoutMs,
  );
  await ensureOk(cfg.label, response);
  const raw = await response.text();
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {
    // Plain text response.
    return { text: raw.trim(), rawKeys: [] };
  }
  const text = collectText(json).join('\n').trim();
  return { text, rawKeys: json && typeof json === 'object' ? Object.keys(json as object) : [] };
}

function collectText(node: unknown, depth = 0): string[] {
  if (depth > 6 || node == null) return [];
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap((n) => collectText(n, depth + 1));
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    for (const key of ['markdown', 'text', 'content', 'output']) {
      if (typeof obj[key] === 'string') return [obj[key] as string];
    }
    return Object.values(obj).flatMap((v) => collectText(v, depth + 1));
  }
  return [];
}
