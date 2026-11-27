import { describe, expect, it } from "vitest";
import { decideCluster, type Candidate } from "../cluster";
import { addToCentroid, cosine, fromPgVector, normalize, toPgVector } from "../vector";

const at = (iso: string) => new Date(iso);
const cand = (id: string, similarity: number, iso = "2026-11-27T10:00:00Z"): Candidate => ({
  id,
  similarity,
  headline: id,
  lastPublishedAt: at(iso),
});

describe("decideCluster", () => {
  const now = at("2026-11-27T12:00:00Z");

  it("starts a new story when there are no candidates", () => {
    expect(decideCluster([], now)).toEqual({ action: "new", bestSimilarity: null });
  });

  it("joins the best candidate when it's very similar and recent", () => {
    expect(decideCluster([cand("a", 0.75), cand("b", 0.9)], now)).toEqual({ action: "join", storyId: "b", similarity: 0.9 });
  });

  it("asks for an LLM check in the ambiguous band", () => {
    const d = decideCluster([cand("a", 0.76)], now);
    expect(d.action).toBe("verify");
  });

  it("starts a new story when nothing is similar enough", () => {
    expect(decideCluster([cand("a", 0.6)], now)).toEqual({ action: "new", bestSimilarity: 0.6 });
  });

  it("never auto-joins on similarity alone when the story is days older", () => {
    // Very similar wording, but 60 hours apart: could be a follow-up or a recurring event.
    const d = decideCluster([cand("a", 0.95, "2026-11-25T00:00:00Z")], now);
    expect(d.action).toBe("verify");
  });

  it("sends a lower-scoring English↔Urdu pair to the LLM check", () => {
    // Real case: Express Urdu vs English petrol-price story scored 0.637.
    const urduStory = { ...cand("petrol-ur", 0.637), languages: ["ur"] };
    expect(decideCluster([urduStory], now, "en")).toEqual({ action: "verify", candidate: urduStory });
  });

  it("does not lower the bar for same-language pairs", () => {
    const englishStory = { ...cand("other-en", 0.637), languages: ["en"] };
    expect(decideCluster([englishStory], now, "en")).toEqual({ action: "new", bestSimilarity: 0.637 });
  });

  it("ignores candidates outside the 72-hour window entirely", () => {
    expect(decideCluster([cand("a", 0.99, "2026-11-20T00:00:00Z")], now)).toEqual({ action: "new", bestSimilarity: null });
  });
});

describe("vector helpers", () => {
  it("computes cosine similarity", () => {
    expect(cosine([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosine([0, 0], [1, 0])).toBe(0);
  });

  it("keeps the centroid normalised and between its members", () => {
    const c = addToCentroid(normalize([1, 0]), 1, normalize([0, 1]));
    expect(Math.hypot(...c)).toBeCloseTo(1);
    expect(cosine(c, [1, 0])).toBeCloseTo(cosine(c, [0, 1]));
  });

  it("round-trips the pgvector text format", () => {
    const v = [0.1234567, -0.5, 1];
    expect(fromPgVector(toPgVector(v))).toEqual([0.123457, -0.5, 1]);
    expect(fromPgVector("not json")).toBeNull();
  });
});
