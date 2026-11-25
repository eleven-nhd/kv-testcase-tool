import { CachedProvider } from './cache.js';
import { GeminiProvider } from './gemini.js';
import { MockProvider } from './mock.js';

export type { LlmProvider, LlmRequest, LlmResponse } from './types.js';
export { CachedProvider } from './cache.js';

/**
 * gemini: needs GEMINI_API_KEY and GEMINI_MODEL in the environment (the model id is intentionally
 *         not hard-coded; run `npm run models` to list the ids your key can use).
 * mock:   offline stand-in for plumbing tests only.
 */
export function createProvider(kind: string, opts: { cache: boolean }): CachedProvider {
  if (kind === 'mock') return new CachedProvider(new MockProvider(), undefined, false);
  if (kind !== 'gemini') throw new Error(`unknown provider "${kind}" (gemini | mock)`);
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!key) throw new Error('GEMINI_API_KEY is not set. Set it in your environment (never paste it into chat).');
  if (!model) throw new Error('GEMINI_MODEL is not set. Run `npm run models` to see ids available to your key.');
  return new CachedProvider(new GeminiProvider(model, key), undefined, opts.cache);
}
