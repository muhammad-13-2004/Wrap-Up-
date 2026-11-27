import "server-only";
import { createGroq } from "@ai-sdk/groq";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import { AIProviderError, type LanguageProvider, type StructuredRequest } from "../types";

/**
 * Groq via the Vercel AI SDK. Uses Groq's strict JSON-schema mode
 * (supported by openai/gpt-oss-20b) and low reasoning effort to keep cost
 * and latency down. Output is validated against the Zod schema either way.
 */

/** Groq says "Please try again in 7.2s" (or "1m3.5s") on per-minute limits. */
export function retryAfterSeconds(message: string): number | null {
  const m = message.match(/try again in (?:(\d+)m)?([\d.]+)s/i);
  if (!m) return null;
  return Number(m[1] ?? 0) * 60 + Number(m[2]);
}

/** Wait at most this long for a per-minute limit to reset; longer waits give up. */
const MAX_RATE_LIMIT_WAIT_S = 20;

export function createGroqProvider(apiKey: string, model: string): LanguageProvider {
  const groq = createGroq({ apiKey });

  async function generateOnce<T>({ name, prompt, schema, maxOutputTokens = 3000 }: StructuredRequest<T>) {
    try {
      const result = await generateText({
        model: groq(model),
        output: Output.object({ schema, name }),
        prompt,
        maxOutputTokens,
        temperature: 0.2,
        // Network/5xx retries only; invalid output is retried by the caller with feedback.
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(60_000),
        providerOptions: {
          groq: { structuredOutputs: true, strictJsonSchema: true, reasoningEffort: "low" },
        },
      });
      return {
        data: result.output as T,
        usage: { inputTokens: result.usage.inputTokens ?? 0, outputTokens: result.usage.outputTokens ?? 0 },
      };
    } catch (error) {
      if (NoObjectGeneratedError.isInstance(error)) {
        throw new AIProviderError(`Model returned invalid ${name} output: ${error.message.slice(0, 300)}`, true, "invalid_output");
      }
      const message = error instanceof Error ? error.message : String(error);
      // Groq validates strict-schema output server-side; treat that as invalid
      // output so the caller's retry-with-feedback can run.
      if (/does not match the expected schema|failed_generation|json_validate_failed/i.test(message)) {
        throw new AIProviderError(`Model returned invalid ${name} output: ${message.slice(0, 300)}`, true, "invalid_output");
      }
      if (/rate limit|429|too many requests/i.test(message)) {
        const wait = retryAfterSeconds(message);
        throw new AIProviderError(`Groq rate limit${wait !== null ? ` (try again in ${wait}s)` : ""}: ${message.slice(0, 160)}`, false, "rate_limit");
      }
      if (/timeout|aborted/i.test(message)) throw new AIProviderError("Groq request timed out", true, "timeout");
      if (/401|invalid api key|unauthorized/i.test(message)) throw new AIProviderError("Groq rejected the API key (check GROQ_API_KEY)", false, "config");
      throw new AIProviderError(`Groq error: ${message.slice(0, 300)}`, true);
    }
  }

  return {
    name: "groq",
    model,
    async generateStructured<T>(request: StructuredRequest<T>) {
      try {
        return await generateOnce(request);
      } catch (error) {
        const wait = error instanceof AIProviderError && error.kind === "rate_limit" ? retryAfterSeconds(error.message) : null;
        if (wait === null || wait > MAX_RATE_LIMIT_WAIT_S) throw error;
        await new Promise((r) => setTimeout(r, Math.ceil((wait + 0.5) * 1000)));
        return generateOnce(request);
      }
    },
  };
}
