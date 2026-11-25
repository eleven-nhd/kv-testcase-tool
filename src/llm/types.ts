export interface LlmRequest {
  system?: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  /** Changes the cache key, so repeated sampling of the same prompt can be stored separately. */
  salt?: string;
  /** Free-form label for logs (e.g. "gen:books", "repair:books_llm.spec.ts"). */
  tag?: string;
}

export interface LlmUsage {
  promptTokens: number;
  outputTokens: number;
}

export interface LlmResponse {
  text: string;
  usage: LlmUsage;
  finishReason?: string;
  cached: boolean;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  generate(req: LlmRequest): Promise<LlmResponse>;
}
