import { describe, expect, it } from "vitest";
import { AIProviderError, type LanguageProvider, type StructuredRequest } from "@/lib/ai/types";
import { readEmbeddingResponse } from "@/lib/ai/providers/cloudflare";
import { retryAfterSeconds } from "@/lib/ai/providers/groq";
import type { PromptArticle } from "../prompts";
import { buildSummaryPrompt } from "../prompts";
import { finalizeStory, type StoryOutput } from "../story-schema";
import { AiBudget, checkSameEvent, summarizeStory, type CallLog } from "../summarize";

const articles: PromptArticle[] = [
  { ref: "A1", publisher: "Dawn", title: "Petrol price reduced by Re1 per litre", description: "Diesel kept unchanged.", publishedAt: "2026-11-27 12:00 UTC", language: "en" },
  { ref: "A2", publisher: "Jang", title: "پیٹرول کی قیمت میں کمی", description: null, publishedAt: "2026-11-27 12:10 UTC", language: "ur" },
];
const catalog = {
  categories: [
    { slug: "business", name: "Business" },
    { slug: "politics", name: "Politics" },
  ],
  topics: [{ slug: "economy", name: "Economy", parent: "business" }],
};

const goodOutput: StoryOutput = {
  headline: "Pakistan cuts petrol price by Re1, keeps diesel unchanged",
  summary_en: "The government reduced the petrol price by Re1 per litre. The diesel price was left unchanged, according to the reports.",
  summary_ur: "حکومت نے پیٹرول کی قیمت میں ایک روپے فی لیٹر کمی کر دی ہے جبکہ ڈیزل کی قیمت برقرار رکھی گئی ہے۔",
  what_happened: ["Petrol price cut by Re1 per litre", "Diesel price unchanged"],
  why_it_matters: "Fuel prices affect transport and household costs across the country.",
  key_takeaways: ["Small petrol cut", "Diesel unchanged"],
  category: "business",
  topics: ["economy", "not-a-real-topic"],
  geography: "pakistan",
  importance: 9,
  reported_claims: [],
  unknowns: ["How long the new price will apply"],
  source_ids: ["A1", "A2", "A9"],
};

const TOPIC_PARENTS = { economy: "business", "ai-policy": "artificial-intelligence", governance: "politics" };

/** Fake provider that replays scripted responses. No network. */
function fakeProvider(script: Array<unknown | Error>): LanguageProvider & { prompts: string[] } {
  const prompts: string[] = [];
  return {
    name: "fake",
    model: "fake-1",
    prompts,
    async generateStructured<T>(req: StructuredRequest<T>) {
      prompts.push(req.prompt);
      const next = script.shift();
      if (next instanceof Error) throw next;
      return { data: next as T, usage: { inputTokens: 100, outputTokens: 50 } };
    },
  };
}

describe("finalizeStory", () => {
  it("drops invented source IDs and unknown topics, clamps importance", () => {
    const r = finalizeStory(goodOutput, { allowedSourceIds: ["A1", "A2"], topicParents: TOPIC_PARENTS });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.story.sourceIds).toEqual(["A1", "A2"]);
    expect(r.story.topics).toEqual(["economy"]);
    expect(r.story.importance).toBe(5);
    expect(r.story.summaryUr).toContain("پیٹرول");
  });

  it("rejects output that cites none of the provided sources", () => {
    const r = finalizeStory({ ...goodOutput, source_ids: ["A7"] }, { allowedSourceIds: ["A1"], topicParents: TOPIC_PARENTS });
    expect(r.ok).toBe(false);
  });

  it("keeps only subtopics that belong to the chosen category", () => {
    // Real case from the first live run: a defence-pact story tagged "ai-policy".
    const r = finalizeStory(
      { ...goodOutput, category: "politics", topics: ["ai-policy", "governance"] },
      { allowedSourceIds: ["A1"], topicParents: TOPIC_PARENTS },
    );
    expect(r.ok && r.story.topics).toEqual(["governance"]);
  });

  it("accepts no category (and then no topics) when nothing fits", () => {
    const r = finalizeStory({ ...goodOutput, category: null, topics: ["economy"] }, { allowedSourceIds: ["A1"], topicParents: TOPIC_PARENTS });
    expect(r.ok && r.story.category).toBeNull();
    expect(r.ok && r.story.topics).toEqual([]);
  });

  it("keeps no Urdu summary rather than a wrong-language one", () => {
    const r = finalizeStory({ ...goodOutput, summary_ur: "This is English, not Urdu at all." }, { allowedSourceIds: ["A1"], topicParents: TOPIC_PARENTS });
    expect(r.ok && r.story.summaryUr).toBeNull();
  });
});

describe("summarizeStory", () => {
  it("returns a finalized story and logs the call", async () => {
    const logs: CallLog[] = [];
    const llm = fakeProvider([goodOutput]);
    const r = await summarizeStory(llm, new AiBudget(5), articles, catalog, (l) => logs.push(l));
    expect(r.ok).toBe(true);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ purpose: "summarize", ok: true, usage: { inputTokens: 100, outputTokens: 50 } });
  });

  it("retries once with the problems spelled out, then succeeds", async () => {
    const llm = fakeProvider([{ ...goodOutput, source_ids: [] }, goodOutput]);
    const r = await summarizeStory(llm, new AiBudget(5), articles, catalog, () => {});
    expect(r.ok).toBe(true);
    expect(llm.prompts).toHaveLength(2);
    expect(llm.prompts[1]).toContain("YOUR PREVIOUS ANSWER WAS REJECTED");
  });

  it("gives up after two invalid answers", async () => {
    const llm = fakeProvider([{ ...goodOutput, source_ids: [] }, { ...goodOutput, source_ids: [] }]);
    const r = await summarizeStory(llm, new AiBudget(5), articles, catalog, () => {});
    expect(r).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("stops immediately on a rate limit (no retry)", async () => {
    const llm = fakeProvider([new AIProviderError("429", false, "rate_limit"), goodOutput]);
    const r = await summarizeStory(llm, new AiBudget(5), articles, catalog, () => {});
    expect(r).toMatchObject({ ok: false, reason: "rate_limited" });
    expect(llm.prompts).toHaveLength(1);
  });

  it("never exceeds the call budget", async () => {
    const llm = fakeProvider([{ ...goodOutput, source_ids: [] }, goodOutput]);
    const budget = new AiBudget(1);
    const r = await summarizeStory(llm, budget, articles, catalog, () => {});
    expect(r).toMatchObject({ ok: false, reason: "budget" });
    expect(llm.prompts).toHaveLength(1);
    expect(budget.remaining).toBe(0);
  });
});

describe("checkSameEvent", () => {
  it("returns the model's verdict", async () => {
    const llm = fakeProvider([{ same_event: false, reason: "Different matches on different days" }]);
    const r = await checkSameEvent(llm, new AiBudget(1), articles[0], [articles[1]], () => {});
    expect(r).toEqual({ ok: true, sameEvent: false, reason: "Different matches on different days" });
  });

  it("refuses to call when the budget is spent", async () => {
    const llm = fakeProvider([]);
    const r = await checkSameEvent(llm, new AiBudget(0), articles[0], [articles[1]], () => {});
    expect(r).toMatchObject({ ok: false, reason: "budget" });
    expect(llm.prompts).toHaveLength(0);
  });
});

describe("prompts", () => {
  it("only include provided report text and the anti-fabrication rules", () => {
    const p = buildSummaryPrompt({ articles, ...catalog });
    expect(p).toContain("Use ONLY information in the reports below");
    expect(p).toContain("is NOT independent confirmation");
    expect(p).toContain("[A1] Dawn");
    expect(p).toContain("پیٹرول کی قیمت میں کمی");
  });
});

describe("retryAfterSeconds", () => {
  it("reads Groq's wait hint", () => {
    expect(retryAfterSeconds("Rate limit reached ... Please try again in 7.25s. Need more tokens?")).toBe(7.25);
    expect(retryAfterSeconds("Please try again in 1m3.5s")).toBe(63.5);
    expect(retryAfterSeconds("no hint here")).toBeNull();
  });
});

describe("readEmbeddingResponse", () => {
  it("reads the Workers AI result wrapper", () => {
    expect(readEmbeddingResponse({ result: { shape: [1, 2], data: [[0.1, 0.2]] }, success: true })).toEqual([[0.1, 0.2]]);
  });
  it("rejects unexpected shapes", () => {
    expect(readEmbeddingResponse({ result: { data: "nope" } })).toBeNull();
    expect(readEmbeddingResponse(null)).toBeNull();
  });
});
