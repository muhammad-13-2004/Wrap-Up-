import { AIProviderError, type LanguageProvider, type Usage } from "@/lib/ai/types";
import { buildSameEventPrompt, buildSummaryPrompt, type PromptArticle } from "./prompts";
import { buildStoryOutputSchema, finalizeStory, sameEventSchema, type FinalStory } from "./story-schema";

/**
 * LLM steps with a hard call budget, one retry for invalid output, and a
 * callback for logging every call. No database access, so they're testable
 * with a fake provider.
 */

export class AiBudget {
  private used = 0;
  constructor(private readonly limit: number) {}
  get remaining() {
    return Math.max(0, this.limit - this.used);
  }
  get spent() {
    return this.used;
  }
  /** Reserves one call; false when the budget is exhausted. */
  take() {
    if (this.used >= this.limit) return false;
    this.used++;
    return true;
  }
}

export type CallLog = {
  purpose: "summarize" | "same_event";
  ok: boolean;
  usage: Usage | null;
  durationMs: number;
  error?: string;
};

type Catalog = {
  categories: { slug: string; name: string }[];
  topics: { slug: string; name: string; parent: string }[];
};

export type SummarizeResult =
  | { ok: true; story: FinalStory }
  | { ok: false; reason: "budget" | "rate_limited" | "invalid" | "provider"; error: string };

export async function summarizeStory(
  llm: LanguageProvider,
  budget: AiBudget,
  articles: PromptArticle[],
  catalog: Catalog,
  onCall: (log: CallLog) => void,
): Promise<SummarizeResult> {
  const schema = buildStoryOutputSchema(catalog.categories.map((c) => c.slug) as [string, ...string[]]);
  let problems: string[] | undefined;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (!budget.take()) return { ok: false, reason: "budget", error: "AI call budget reached" };
    const started = Date.now();
    try {
      const { data, usage } = await llm.generateStructured({
        name: "story_briefing",
        prompt: buildSummaryPrompt({ articles, ...catalog, retryProblems: problems }),
        schema,
        maxOutputTokens: 3500,
      });
      const result = finalizeStory(data, {
        allowedSourceIds: articles.map((a) => a.ref),
        topicParents: Object.fromEntries(catalog.topics.map((t) => [t.slug, t.parent])),
      });
      onCall({ purpose: "summarize", ok: result.ok, usage, durationMs: Date.now() - started, error: result.ok ? undefined : result.problems.join("; ") });
      if (result.ok) return result;
      problems = result.problems;
    } catch (error) {
      const err = error instanceof AIProviderError ? error : new AIProviderError(String(error), false);
      onCall({ purpose: "summarize", ok: false, usage: null, durationMs: Date.now() - started, error: err.message });
      if (err.kind === "rate_limit") return { ok: false, reason: "rate_limited", error: err.message };
      if (err.kind !== "invalid_output" || attempt === 1) return { ok: false, reason: err.kind === "invalid_output" ? "invalid" : "provider", error: err.message };
      problems = ["The output did not match the required JSON structure. Return every field exactly as specified."];
    }
  }
  return { ok: false, reason: "invalid", error: `Output rejected twice: ${(problems ?? []).join("; ")}` };
}

export type SameEventResult =
  | { ok: true; sameEvent: boolean; reason: string }
  | { ok: false; reason: "budget" | "rate_limited" | "provider"; error: string };

export async function checkSameEvent(
  llm: LanguageProvider,
  budget: AiBudget,
  article: PromptArticle,
  storyArticles: PromptArticle[],
  onCall: (log: CallLog) => void,
): Promise<SameEventResult> {
  if (!budget.take()) return { ok: false, reason: "budget", error: "AI call budget reached" };
  const started = Date.now();
  try {
    const { data, usage } = await llm.generateStructured({
      name: "same_event_check",
      prompt: buildSameEventPrompt({ article, storyArticles }),
      schema: sameEventSchema,
      maxOutputTokens: 800,
    });
    onCall({ purpose: "same_event", ok: true, usage, durationMs: Date.now() - started });
    return { ok: true, sameEvent: data.same_event, reason: data.reason.slice(0, 300) };
  } catch (error) {
    const err = error instanceof AIProviderError ? error : new AIProviderError(String(error), false);
    onCall({ purpose: "same_event", ok: false, usage: null, durationMs: Date.now() - started, error: err.message });
    return { ok: false, reason: err.kind === "rate_limit" ? "rate_limited" : "provider", error: err.message };
  }
}
