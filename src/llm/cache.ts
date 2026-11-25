import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { LlmProvider, LlmRequest, LlmResponse, LlmUsage } from './types.js';

export interface CallRecord {
  tag?: string;
  key: string;
  cached: boolean;
  usage: LlmUsage;
  finishReason?: string;
}

/**
 * Wraps a provider with an on-disk cache (reproducibility + cost control) and a call log
 * (token accounting for the experiment manifest). Same request => same response, until the
 * request's `salt` changes.
 */
export class CachedProvider implements LlmProvider {
  readonly calls: CallRecord[] = [];

  constructor(
    private readonly inner: LlmProvider,
    private readonly dir = path.join(process.cwd(), '.cache', 'llm'),
    private readonly useCache = true,
  ) {}

  get name() { return this.inner.name; }
  get model() { return this.inner.model; }

  async generate(req: LlmRequest): Promise<LlmResponse> {
    const key = createHash('sha256')
      .update(JSON.stringify([this.name, this.model, req.system ?? '', req.prompt, req.temperature ?? 0.2, req.maxOutputTokens ?? 0, req.salt ?? '']))
      .digest('hex');
    const file = path.join(this.dir, `${key}.json`);

    if (this.useCache && existsSync(file)) {
      const hit: LlmResponse = { ...JSON.parse(readFileSync(file, 'utf8')), cached: true };
      this.calls.push({ tag: req.tag, key, cached: true, usage: hit.usage, finishReason: hit.finishReason });
      return hit;
    }
    const res = await this.inner.generate(req);
    if (this.useCache) {
      mkdirSync(this.dir, { recursive: true });
      writeFileSync(file, JSON.stringify({ ...res, cached: false }, null, 2));
    }
    this.calls.push({ tag: req.tag, key, cached: false, usage: res.usage, finishReason: res.finishReason });
    return res;
  }

  /** Tokens actually spent (cache hits are free). */
  summary() {
    const spent = this.calls.filter((c) => !c.cached);
    return {
      provider: this.name,
      model: this.model,
      calls: this.calls.length,
      cacheHits: this.calls.length - spent.length,
      promptTokens: spent.reduce((n, c) => n + c.usage.promptTokens, 0),
      outputTokens: spent.reduce((n, c) => n + c.usage.outputTokens, 0),
    };
  }
}
