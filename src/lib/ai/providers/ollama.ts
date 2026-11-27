import "server-only";
import { z } from "zod";
import { AIProviderError, type EmbeddingProvider, type LanguageProvider, type StructuredRequest } from "../types";

/**
 * Optional local provider for development (https://ollama.com). Uses Ollama's
 * JSON-schema `format` for structured output and /api/embed for embeddings.
 * Model capabilities vary: output is always re-validated with Zod.
 */

async function post(baseUrl: string, path: string, body: unknown, timeoutMs: number) {
  let res: Response;
  try {
    res = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new AIProviderError(`Ollama unreachable at ${baseUrl}: ${error instanceof Error ? error.message : error}`, true, "timeout");
  }
  if (!res.ok) throw new AIProviderError(`Ollama HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`, res.status >= 500);
  return res.json();
}

export function createOllamaLanguage(baseUrl: string, model: string): LanguageProvider {
  return {
    name: "ollama",
    model,
    async generateStructured<T>({ prompt, schema }: StructuredRequest<T>) {
      const body = (await post(
        baseUrl,
        "/api/chat",
        {
          model,
          stream: false,
          format: z.toJSONSchema(schema),
          options: { temperature: 0.2 },
          messages: [{ role: "user", content: prompt }],
        },
        180_000,
      )) as { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number };

      let parsed: unknown;
      try {
        parsed = JSON.parse(body.message?.content ?? "");
      } catch {
        throw new AIProviderError("Ollama returned non-JSON output", true, "invalid_output");
      }
      const result = schema.safeParse(parsed);
      if (!result.success) throw new AIProviderError(`Ollama output failed validation: ${result.error.message.slice(0, 200)}`, true, "invalid_output");
      return { data: result.data, usage: { inputTokens: body.prompt_eval_count ?? 0, outputTokens: body.eval_count ?? 0 } };
    },
  };
}

export function createOllamaEmbeddings(baseUrl: string, model: string, dimensions: number): EmbeddingProvider {
  return {
    name: "ollama",
    model,
    dimensions,
    async embed(texts) {
      const body = (await post(baseUrl, "/api/embed", { model, input: texts }, 120_000)) as { embeddings?: number[][] };
      const vectors = body.embeddings;
      if (!vectors || vectors.length !== texts.length || vectors.some((v) => v.length !== dimensions)) {
        throw new AIProviderError(`Ollama embeddings must be ${dimensions}-dimensional to match the database`, false, "config");
      }
      return vectors;
    },
  };
}
