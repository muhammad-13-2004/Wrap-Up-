/**
 * Prompt builders. Only the publisher-provided title and short description
 * are ever sent; never full article text, never any user data.
 * Instructions go in the user message (Groq advises against system prompts
 * for reasoning models).
 */

export type PromptArticle = {
  /** Short local ID ("A1") so the model can't confuse or invent UUIDs. */
  ref: string;
  publisher: string;
  title: string;
  description: string | null;
  publishedAt: string;
  language: "en" | "ur";
};

function articleBlock(a: PromptArticle) {
  return [
    `[${a.ref}] ${a.publisher} · ${a.publishedAt} · ${a.language === "ur" ? "Urdu" : "English"}`,
    `Title: ${a.title}`,
    a.description ? `Description: ${a.description}` : "Description: (none provided)",
  ].join("\n");
}

function groupTopics(topics: { slug: string; parent: string }[]) {
  const byParent = new Map<string, string[]>();
  for (const t of topics) byParent.set(t.parent, [...(byParent.get(t.parent) ?? []), t.slug]);
  return [...byParent.entries()].map(([parent, slugs]) => `${parent}: ${slugs.join(", ")}`).join("; ");
}

export function buildSummaryPrompt(input: {
  articles: PromptArticle[];
  categories: { slug: string; name: string }[];
  topics: { slug: string; name: string; parent: string }[];
  retryProblems?: string[];
}) {
  const { articles, categories, topics, retryProblems } = input;
  return `You are the editor of WrapUp, a personalized newspaper. Several publishers' reports about one news event are below. Write ONE neutral briefing about the event.

STRICT RULES
- Use ONLY information in the reports below. Do not add facts, numbers, names, quotes, dates or context that are not in them. If something is not stated, do not state it.
- Attribute claims. When a person, party, government or organisation says something, put it in reported_claims with who said it. Do not present claims as established fact.
- Several outlets repeating the same report is NOT independent confirmation. Never say something is "confirmed" or "verified" unless the reports themselves say it was independently confirmed.
- Put what the reports leave unclear or unanswered in unknowns (e.g. causes, numbers, next steps that are not reported). Use an empty list if nothing obvious is missing.
- Write simply, for a general reader. No jargon, no opinions, no sensational words.
- Names and titles must match the reports exactly. Copy English spellings from English reports. For a person named only in an Urdu report, use the common English spelling only if you are certain of it; otherwise refer to them by their role. Translate titles precisely (e.g. "نائب وزیر اعظم" = Deputy Prime Minister, not Prime Minister). Never merge two roles held by one person into two people, or the reverse.

FIELDS
- headline: a clear, factual headline in English (max ~12 words).
- summary_en: 2–3 short sentences in English.
- summary_ur: the same summary written naturally in Urdu (Urdu script), not a word-for-word translation. Use standard Urdu news wording and keep the same meaning: deaths in accidents, disasters or collapses are "جاں بحق" or "ہلاک", never "قتل" (which means murder); keep numbers and names exactly as reported.
- what_happened: 2–4 short factual bullet points.
- why_it_matters: 1–2 sentences on why this matters to readers, without speculation beyond the reports.
- key_takeaways: 1–3 short takeaways.
- category: the single best fit from this list (slug), or null if none genuinely fits (for example accidents, crime or local incidents): ${categories.map((c) => `${c.slug} (${c.name})`).join(", ")}.
- topics: 0–3 subtopic slugs that belong to the chosen category and clearly describe the event (not just a shared word), else []. Subtopics by category: ${groupTopics(topics)}.
- geography: "pakistan" if the event is mainly about Pakistan, otherwise "global".
- importance: 1 (minor) to 5 (major national/international significance), based only on what is reported.
- reported_claims: list of {claim, attributed_to}; [] if none.
- unknowns: list of strings; [] if none.
- source_ids: the IDs in square brackets (e.g. "A1") of the reports you used.
${retryProblems?.length ? `\nYOUR PREVIOUS ANSWER WAS REJECTED. Fix these problems:\n- ${retryProblems.join("\n- ")}\n` : ""}
REPORTS
${articles.map(articleBlock).join("\n\n")}`;
}

export function buildSameEventPrompt(input: { article: PromptArticle; storyArticles: PromptArticle[] }) {
  return `Decide whether a new news report describes the SAME specific real-world event as an existing story. Reports may be in English or Urdu.

Same event means the same specific occurrence (same incident, announcement, match, decision or meeting), not merely the same topic, country or people. Two different matches, two different price changes, or two statements on different days are DIFFERENT events.

Reports often describe one event at different levels of detail. Neighbouring or alternative place names (e.g. a locality and the area around it), updated casualty counts, or different angles on the same meeting still describe the SAME event when the key specifics match: the same named people, the same incident, the same day. Decide on those specifics, not on wording.

Answer with same_event (true/false) and a one-sentence reason that names the deciding detail.

NEW REPORT
${articleBlock(input.article)}

EXISTING STORY
${input.storyArticles.map(articleBlock).join("\n\n")}`;
}
