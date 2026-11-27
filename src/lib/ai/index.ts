import "server-only";
import { createCloudflareEmbeddings } from "./providers/cloudflare";
import { createGroqProvider } from "./providers/groq";
import { createOllamaEmbeddings, createOllamaLanguage } from "./providers/ollama";
import type { EmbeddingProvider, LanguageProvider } from "./types";

/**
 * Picks providers from environment variables. Returns a clear message
 * (never a fake provider) when something isn't configured.
 *
 *   AI_PROVIDER=groq|ollama            AI_MODEL=openai/gpt-oss-20b
 *   EMBEDDING_PROVIDER=cloudflare|ollama  EMBEDDING_MODEL=@cf/baai/bge-m3
 */

/** Database vector columns are vector(1024); embeddings must match. */
export const EMBEDDING_DIMENSIONS = 1024;

type Configured<T> = { ok: true; provider: T } | { ok: false; error: string };

const env = (key: string) => process.env[key]?.trim().replace(/^"|"$/g, "") || undefined;

export function getLanguageProvider(): Configured<LanguageProvider> {
  const provider = env("AI_PROVIDER") ?? "groq";
  const model = env("AI_MODEL");
  switch (provider) {
    case "groq": {
      const key = env("GROQ_API_KEY");
      if (!key) return { ok: false, error: "GROQ_API_KEY isn't set in .env.local." };
      return { ok: true, provider: createGroqProvider(key, model ?? "openai/gpt-oss-20b") };
    }
    case "ollama":
      return { ok: true, provider: createOllamaLanguage(env("OLLAMA_BASE_URL") ?? "http://localhost:11434", model ?? "llama3.1") };
    default:
      return { ok: false, error: `AI_PROVIDER "${provider}" isn't supported. Use "groq" or "ollama".` };
  }
}

export function getEmbeddingProvider(): Configured<EmbeddingProvider> {
  const provider = env("EMBEDDING_PROVIDER") ?? "cloudflare";
  switch (provider) {
    case "cloudflare": {
      const account = env("CLOUDFLARE_ACCOUNT_ID");
      const token = env("CLOUDFLARE_API_TOKEN");
      if (!account || !token) return { ok: false, error: "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN must be set in .env.local." };
      return { ok: true, provider: createCloudflareEmbeddings(account, token, env("EMBEDDING_MODEL") ?? "@cf/baai/bge-m3") };
    }
    case "ollama":
      return {
        ok: true,
        provider: createOllamaEmbeddings(env("OLLAMA_BASE_URL") ?? "http://localhost:11434", env("EMBEDDING_MODEL") ?? "bge-m3", EMBEDDING_DIMENSIONS),
      };
    default:
      return { ok: false, error: `EMBEDDING_PROVIDER "${provider}" isn't supported. Use "cloudflare" or "ollama".` };
  }
}

export function getAiLimits() {
  const num = (key: string, fallback: number) => {
    const n = Number(env(key));
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
  };
  return { perRun: num("AI_MAX_CALLS_PER_RUN", 12), perDay: num("AI_MAX_CALLS_PER_DAY", 200) };
}
