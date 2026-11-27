import type { z } from "zod";

/**
 * Provider-neutral AI interfaces. Processing code depends only on these, so
 * Groq, Mistral, Ollama or Cloudflare can be swapped through env settings.
 */

export type Usage = { inputTokens: number; outputTokens: number };

export type StructuredRequest<T> = {
  /** Short schema name sent to providers that support named schemas. */
  name: string;
  prompt: string;
  schema: z.ZodType<T>;
  maxOutputTokens?: number;
};

export interface LanguageProvider {
  readonly name: string;
  readonly model: string;
  generateStructured<T>(request: StructuredRequest<T>): Promise<{ data: T; usage: Usage }>;
}

export interface EmbeddingProvider {
  readonly name: string;
  readonly model: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

/** An AI failure with enough detail to decide whether retrying makes sense. */
export class AIProviderError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly kind: "config" | "rate_limit" | "invalid_output" | "provider" | "timeout" = "provider",
  ) {
    super(message);
    this.name = "AIProviderError";
  }
}
