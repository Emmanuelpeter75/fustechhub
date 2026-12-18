// Live web search for questions the stored knowledge cannot answer.
// Uses Gemini with Google Search grounding, through the Gemini key that is already configured.
// It returns null on any problem, so a failed search never breaks a chat. The question text is never logged.
import { chatProviders, env } from './config.ts';
import type { Passage } from './rag.ts';

export interface WebResult {
  text: string;
  sources: { title: string; url: string }[];
}

export function parseGroundedResponse(json: Record<string, unknown>): WebResult | null {
  const candidate = (json.candidates as {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[] | undefined)?.[0];
  const text = (candidate?.content?.parts ?? []).filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('').trim();
  if (text.length < 40) return null;
  const sources = (candidate?.groundingMetadata?.groundingChunks ?? [])
    .map((c) => ({ title: c.web?.title ?? '', url: c.web?.uri ?? '' }))
    .filter((s) => /^https:\/\//.test(s.url))
    .slice(0, 5);
  return { text: text.slice(0, 2500), sources };
}

export async function liveWebSearch(question: string, fetchImpl: typeof fetch = fetch): Promise<WebResult | null> {
  const cfg = chatProviders().gemini;
  const key = env(cfg.apiKeyEnv);
  if (!key) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const prompt = [
      'Search the web and answer factually and briefly (under 250 words).',
      'Context: the Federal University of Science and Technology, Epe (FUSTECH), Lagos State, Nigeria, which shares the LASU Epe campus. Prefer the official FUSTECH website and reputable news sources.',
      'State the date of each fact when you know it. If you are unsure or sources disagree, say so. Never guess admission, fee or deadline details.',
      `Question: ${question.slice(0, 600)}`,
    ].join('\n');
    const response = await fetchImpl(`${cfg.endpoint}/models/${cfg.model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 900 },
      }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return parseGroundedResponse((await response.json()) as Record<string, unknown>);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Wraps a web result as a source passage so it is labelled as external and unverified. */
export function webPassage(result: WebResult): Passage {
  const links = result.sources.map((s) => `${s.title || 'Source'}: ${s.url}`).join('\n');
  return {
    chunk_id: -1,
    document_id: 'live-web',
    content: `${result.text}${links ? `\n\nPages found:\n${links}` : ''}`,
    title: 'Live web search',
    url: result.sources[0]?.url ?? '',
    source_name: 'Web',
    source_kind: 'external',
    trust: 'external',
    category: 'web',
    published_at: null,
    retrieved_at: new Date().toISOString(),
    similarity: 0,
  };
}
