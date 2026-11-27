import "server-only";
import { AIProviderError, type EmbeddingProvider } from "../types";

const BATCH = 50;

/** Pulls the vectors out of the Workers AI response, whichever shape it uses. */
export function readEmbeddingResponse(body: unknown): number[][] | null {
  if (!body || typeof body !== "object") return null;
  const result = (body as { result?: unknown }).result ?? body;
  if (!result || typeof result !== "object") return null;
  const data = (result as { data?: unknown }).data ?? (result as { response?: unknown }).response;
  if (!Array.isArray(data) || !data.every((v) => Array.isArray(v) && v.every((n) => typeof n === "number"))) return null;
  return data as number[][];
}

/**
 * Cloudflare Workers AI embeddings (default @cf/baai/bge-m3: multilingual,
 * 1024 dimensions). Batches requests and retries once on transient errors.
 */
export function createCloudflareEmbeddings(accountId: string, apiToken: string, model: string): EmbeddingProvider {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`;
  const dimensions = 1024;

  async function call(texts: string[], attempt = 0): Promise<number[][]> {
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text: texts }),
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      if (attempt === 0) return call(texts, 1);
      throw new AIProviderError(`Cloudflare embeddings unreachable: ${error instanceof Error ? error.message : error}`, true, "timeout");
    }

    if (res.status === 401 || res.status === 403) {
      throw new AIProviderError("Cloudflare rejected the token (needs Workers AI Read + Edit; check CLOUDFLARE_API_TOKEN / ACCOUNT_ID)", false, "config");
    }
    if (res.status === 429 || res.status >= 500) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 2000));
        return call(texts, 1);
      }
      throw new AIProviderError(`Cloudflare embeddings HTTP ${res.status}`, res.status >= 500, res.status === 429 ? "rate_limit" : "provider");
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      throw new AIProviderError(`Cloudflare embeddings HTTP ${res.status}: ${JSON.stringify(body).slice(0, 200)}`, false);
    }
    const vectors = readEmbeddingResponse(body);
    if (!vectors || vectors.length !== texts.length || vectors.some((v) => v.length !== dimensions)) {
      throw new AIProviderError(`Unexpected embeddings response shape: ${JSON.stringify(body).slice(0, 200)}`, false, "invalid_output");
    }
    return vectors;
  }

  return {
    name: "cloudflare",
    model,
    dimensions,
    async embed(texts) {
      const out: number[][] = [];
      for (let i = 0; i < texts.length; i += BATCH) {
        out.push(...(await call(texts.slice(i, i + BATCH))));
      }
      return out;
    },
  };
}
