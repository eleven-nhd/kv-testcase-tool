import type { LlmProvider, LlmRequest, LlmResponse } from './types.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Minimal Gemini REST client (no SDK). The API key is sent in a header and never logged. */
export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini';
  readonly model: string;

  constructor(model: string, private readonly apiKey: string) {
    this.model = model.replace(/^models\//, '');
  }

  async generate(req: LlmRequest): Promise<LlmResponse> {
    const body = {
      ...(req.system ? { systemInstruction: { parts: [{ text: req.system }] } } : {}),
      contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
      generationConfig: {
        temperature: req.temperature ?? 0.2,
        maxOutputTokens: req.maxOutputTokens ?? 16384,
      },
    };
    const url = `${BASE}/models/${encodeURIComponent(this.model)}:generateContent`;

    let lastErr = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(180_000),
      }).catch((e: Error) => e);

      if (res instanceof Error) {
        lastErr = res.message;
      } else if (res.status === 429 || res.status >= 500) {
        const text = await res.text();
        if (res.status === 429) {
          const q = parseQuota(text);
          // Zero quota or a per-DAY quota will not recover within our retry window: fail fast with the exact quota ids.
          if (q.daily || /limit: 0/.test(text))
            throw new Error(`Gemini quota exhausted for model ${this.model} [${q.ids.join(', ') || 'unknown quota'}]: ${text.replace(/\s+/g, ' ').slice(0, 300)}`);
          // A per-MINUTE style limit: wait as long as Google says (capped), then retry.
          lastErr = `HTTP 429 [${q.ids.join(', ') || 'unknown quota'}]`;
          if (attempt < 7) {
            await sleep(Math.min(120, q.retrySeconds ?? 20 * (attempt + 1)) * 1000 + 1000);
            continue;
          }
        } else {
          lastErr = `HTTP ${res.status} ${text.replace(/\s+/g, ' ').slice(0, 160)}`;
        }
      } else if (!res.ok) {
        throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 500)}`);
      } else {
        const data: any = await res.json();
        const cand = data.candidates?.[0];
        const text = (cand?.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
        if (!text && data.promptFeedback?.blockReason)
          throw new Error(`Gemini blocked the prompt: ${data.promptFeedback.blockReason}`);
        return {
          text,
          finishReason: cand?.finishReason,
          usage: {
            promptTokens: data.usageMetadata?.promptTokenCount ?? 0,
            outputTokens: (data.usageMetadata?.candidatesTokenCount ?? 0) + (data.usageMetadata?.thoughtsTokenCount ?? 0),
          },
          cached: false,
        };
      }
      await sleep(1500 * 2 ** attempt);
    }
    throw new Error(`Gemini request failed after retries (${lastErr})`);
  }
}

/** Quota ids that were violated and the server's suggested wait, from a Google API 429 body. */
export function parseQuota(body: string): { ids: string[]; daily: boolean; retrySeconds?: number } {
  let ids: string[] = [];
  let retrySeconds: number | undefined;
  try {
    const j = JSON.parse(body);
    for (const d of j.error?.details ?? []) {
      for (const v of d.violations ?? []) if (v.quotaId) ids.push(String(v.quotaId));
      const m = String(d.retryDelay ?? '').match(/^([\d.]+)s$/);
      if (m) retrySeconds = Math.ceil(Number(m[1]));
    }
  } catch {
    // not JSON: fall back to the free-text description
    if (/per day/i.test(body)) ids = ['per-day (from text)'];
  }
  return { ids, daily: ids.some((i) => /PerDay/i.test(i) || /per-day/.test(i)), retrySeconds };
}

/** Models the key can use for generateContent - lets the user pick a valid GEMINI_MODEL. */
export async function listGeminiModels(apiKey: string): Promise<string[]> {
  const res = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': apiKey } });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data: any = await res.json();
  return (data.models ?? [])
    .filter((m: any) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m: any) => String(m.name).replace(/^models\//, ''));
}
