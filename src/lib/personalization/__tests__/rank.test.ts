import { describe, expect, it } from "vitest";
import {
  diversityComponent,
  freshnessComponent,
  geographyComponent,
  interestComponent,
  pickStories,
  planEdition,
  readingMinutes,
  scoreStory,
  type CandidateStory,
  type Reader,
} from "../rank";

const NOW = new Date("2026-11-28T08:00:00Z");
const names = {
  topics: { business: "Business", sports: "Sports", technology: "Technology", politics: "Politics" },
  subtopics: { cricket: "Cricket", markets: "Markets" },
};

function story(id: string, over: Partial<CandidateStory> = {}): CandidateStory {
  return {
    id,
    category: null,
    topics: [],
    geography: "pakistan",
    importance: 3,
    sourceCount: 1,
    publishers: ["Dawn"],
    lastPublishedAt: new Date("2026-11-28T06:00:00Z"),
    interestSimilarity: null,
    processed: true,
    hasImage: false,
    text: "",
    ...over,
  };
}

const reader: Reader = { topics: ["business", "sports"], subtopics: ["cricket"], coverage: "both", region: null, readingDepth: "balanced" };

describe("components", () => {
  it("rates a followed subtopic above a followed category above a semantic match", () => {
    const sub = interestComponent(story("a", { category: "sports", topics: ["cricket"] }), reader, names);
    const cat = interestComponent(story("b", { category: "business" }), reader, names);
    const sem = interestComponent(story("c", { category: "science", interestSimilarity: 0.6 }), reader, names);
    expect(sub.value).toBe(1);
    expect(sub.reason).toBe("You follow Cricket");
    expect(cat.value).toBe(0.85);
    expect(sem.value).toBeGreaterThan(0);
    expect(sem.value).toBeLessThanOrEqual(0.7);
    expect(interestComponent(story("d", { category: "science", interestSimilarity: 0.3 }), reader, names).value).toBe(0);
  });

  it("matches geography and the reader's city", () => {
    const pk: Reader = { ...reader, coverage: "pakistan", region: "Karachi" };
    expect(geographyComponent(story("a", { geography: "global" }), pk).value).toBe(0.25);
    expect(geographyComponent(story("b", { geography: "pakistan" }), pk).value).toBe(1);
    expect(geographyComponent(story("c", { geography: "global", text: "Rain floods KARACHI streets" }), pk)).toEqual({ value: 1, reason: "About Karachi" });
  });

  it("halves freshness every 12 hours", () => {
    expect(freshnessComponent(story("a", { lastPublishedAt: NOW }), NOW)).toBe(1);
    expect(freshnessComponent(story("a", { lastPublishedAt: new Date(NOW.getTime() - 12 * 3_600_000) }), NOW)).toBeCloseTo(0.5);
  });

  it("lowers diversity for repeated categories and publishers", () => {
    const picked = pickStories([scoreStory(story("x", { category: "business" }), reader, names, NOW)], 1);
    expect(diversityComponent(story("y", { category: "business" }), picked)).toBeCloseTo(1 - 0.34 - 0.2);
    expect(diversityComponent(story("z", { category: "sports", publishers: ["BBC"] }), picked)).toBe(1);
  });
});

describe("pickStories", () => {
  it("avoids filling the edition with one category when others are close", () => {
    const candidates = [
      story("b1", { category: "business", publishers: ["Dawn"] }),
      story("b2", { category: "business", publishers: ["Dawn"] }),
      story("b3", { category: "business", publishers: ["Dawn"] }),
      story("s1", { category: "sports", publishers: ["Geo News"] }),
    ].map((s) => scoreStory(s, reader, names, NOW));
    const picked = pickStories(candidates, 3).map((p) => p.story.id);
    expect(picked).toContain("s1");
  });
});

describe("planEdition", () => {
  const candidates = [
    story("lead", { category: "business", importance: 5, hasImage: true, publishers: ["Dawn", "Business Recorder"], sourceCount: 2 }),
    story("cricket", { category: "sports", topics: ["cricket"] }),
    story("biz2", { category: "business", publishers: ["Business Recorder"] }),
    story("tech", { category: "technology", interestSimilarity: 0.2, importance: 2 }),
    story("major", { category: "politics", importance: 5, sourceCount: 4, publishers: ["Dawn", "Geo News", "Jang", "BBC Urdu"] }),
    story("old", { category: "business", lastPublishedAt: new Date("2026-11-26T08:00:00Z") }),
  ];

  it("leads with a relevant story, keeps irrelevant ones out, and adds Must Know", () => {
    const plan = planEdition(candidates, reader, names, NOW);
    const all = [plan.lead, ...plan.briefing, ...plan.sections.flatMap((s) => s.stories)].map((p) => p!.story.id);
    expect(plan.lead?.story.id).toBe("lead");
    expect(all).toContain("cricket");
    expect(all).not.toContain("tech");
    // Major politics story isn't an interest, but is important enough for Must Know.
    expect(plan.mustKnow.map((p) => p.story.id)).toContain("major");
    expect(plan.mustKnow[0].reasons).toContain("Major story today");
    // Every pick explains itself.
    expect(plan.lead?.reasons).toContain("You follow Business");
  });

  it("never repeats a story across sections", () => {
    const plan = planEdition(candidates, reader, names, NOW);
    const ids = [plan.lead, ...plan.briefing, ...plan.sections.flatMap((s) => s.stories), ...plan.mustKnow].map((p) => p!.story.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("respects reading depth for edition size", () => {
    const many = Array.from({ length: 30 }, (_, i) => story(`s${i}`, { category: i % 2 ? "business" : "sports", publishers: [`P${i}`] }));
    const quick = planEdition(many, { ...reader, readingDepth: "quick" }, names, NOW);
    const count = (p: ReturnType<typeof planEdition>) => (p.lead ? 1 : 0) + p.briefing.length + p.sections.reduce((n, s) => n + s.stories.length, 0);
    expect(count(quick)).toBe(8);
    expect(count(planEdition(many, { ...reader, readingDepth: "in_depth" }, names, NOW))).toBe(16);
  });

  it("tops up a thin edition with important regional stories, labelled as such", () => {
    const thin = [
      story("only-match", { category: "business" }),
      story("big-local", { category: "politics", importance: 5 }),
    ];
    const plan = planEdition(thin, reader, names, NOW);
    const all = [plan.lead, ...plan.briefing, ...plan.sections.flatMap((s) => s.stories)].map((p) => p!);
    const topUp = all.find((p) => p.story.id === "big-local");
    expect(topUp?.reasons).toContain("Top story in your part of the world");
  });

  it("files unsummarised stories under 'More from your sources', not a region section", () => {
    // Real case: a Pakistani sports feed's England v Australia story landed in "Pakistan Today".
    const many = [
      ...Array.from({ length: 6 }, (_, i) => story(`p${i}`, { category: "sports", publishers: [`P${i}`] })),
      story("raw", { processed: false, category: null, interestSimilarity: 0.6, geography: "pakistan" }),
    ];
    const plan = planEdition(many, reader, names, NOW);
    const pakistan = plan.sections.find((s) => s.key === "pakistan");
    expect(pakistan?.stories.some((p) => p.story.id === "raw") ?? false).toBe(false);
    const more = plan.sections.find((s) => s.key === "more");
    const all = [plan.lead, ...plan.briefing, ...plan.sections.flatMap((s) => s.stories)].map((p) => p!.story.id);
    expect(all).toContain("raw");
    if (!plan.briefing.some((p) => p.story.id === "raw") && plan.lead?.story.id !== "raw") {
      expect(more?.title).toBe("More from your sources");
    }
  });

  it("leaves out weak semantic matches that couldn't explain themselves", () => {
    // Real case: a story at similarity ~0.46 (score 0.32) got in with no reason.
    const plan = planEdition([story("weak", { category: "science", interestSimilarity: 0.46 })], { ...reader, coverage: "global" }, names, NOW);
    expect(plan.lead).toBeNull();
  });

  it("labels widely reported Must Know stories honestly", () => {
    const plan = planEdition(
      [story("biz", { category: "business" }), story("petrol", { category: "economy-x", importance: 2, sourceCount: 3 })],
      reader,
      names,
      NOW,
    );
    const petrol = plan.mustKnow.find((p) => p.story.id === "petrol");
    expect(petrol?.reasons).toContain("Widely reported today");
    expect(petrol?.reasons).not.toContain("Major story today");
  });

  it("returns an empty plan when nothing matches", () => {
    const plan = planEdition([story("x", { category: "technology", geography: "global", importance: 1 })], { ...reader, coverage: "pakistan" }, names, NOW);
    expect(plan.lead).toBeNull();
  });
});

describe("readingMinutes", () => {
  it("scales with depth", () => {
    expect(readingMinutes(12, "quick")).toBeLessThan(readingMinutes(12, "in_depth"));
  });
});
