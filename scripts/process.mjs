// Runs one AI processing pass (embed → cluster → summarise) on a running server.
// Usage:
//   npm run process -- --limit 25 --summaries 5
//   npm run process -- --sources dawn-business,brecorder,jang --limit 20 --summaries 5
//   npm run process -- --stories <uuid>,<uuid> --limit 1 --summaries 3   (re-summarise specific stories)
//   npm run process -- --url https://your-deployment.example
// Reads CRON_SECRET from .env.local (via node --env-file).

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const base = (opt("url") ?? "http://localhost:3000").replace(/\/$/, "");
const secret = process.env.CRON_SECRET?.trim().replace(/^"|"$/g, "");
if (!secret) {
  console.error("CRON_SECRET is missing from .env.local");
  process.exit(1);
}

const body = {};
if (opt("limit")) body.articleLimit = Number(opt("limit"));
if (opt("summaries")) body.maxSummaries = Number(opt("summaries"));
if (opt("sources")) body.sources = opt("sources").split(",").map((s) => s.trim()).filter(Boolean);
if (opt("stories")) body.storyIds = opt("stories").split(",").map((s) => s.trim()).filter(Boolean);

let res;
try {
  res = await fetch(`${base}/api/process`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
} catch (error) {
  console.error(`Couldn't reach ${base}. Is the dev server running (npm run dev)?\n${error.message}`);
  process.exit(1);
}
const out = await res.json().catch(() => ({}));
if (!out.ok) {
  console.error(`Processing did not run (HTTP ${res.status}): ${out.error ?? JSON.stringify(out)}`);
  process.exit(1);
}

console.log(
  `Run ${out.status} in ${(out.durationMs / 1000).toFixed(1)}s: ${out.articles} articles (${out.embedded} embedded) → ` +
    `${out.storiesCreated} new stories, ${out.storiesJoined} joined existing`,
);
console.log(
  `Same-event checks: ${out.sameEventChecks.checked} (${out.sameEventChecks.same} same, ${out.sameEventChecks.different} different, ${out.sameEventChecks.skipped} skipped)`,
);
console.log(
  `Summaries: ${out.summaries.done} done, ${out.summaries.failed} failed, ${out.summaries.notAttempted} left for later`,
);
console.log(
  `AI: ${out.aiCalls} calls, ${out.inputTokens} input + ${out.outputTokens} output tokens ≈ $${out.estimatedCostUsd} ` +
    `(budget left today: ${out.budget.remainingToday} calls)`,
);
console.log("\nGrouping decisions:");
for (const d of out.decisions) {
  console.log(`  ${d.action.padEnd(10)} sim=${d.similarity ?? "-"}  ${d.article}${d.action === "joined" ? `  →  ${d.story}` : ""}${d.reason ? `\n             reason: ${d.reason}` : ""}`);
}
if (out.stories.length) {
  console.log("\nStories summarised this run:");
  for (const s of out.stories) console.log(`  [${s.status}] ${s.headline}  (${s.sources} sources: ${s.publishers.join(", ")})${s.note ? `  ${s.note}` : ""}`);
}
if (out.errors.length) {
  console.log("\nErrors:");
  for (const e of out.errors) console.log(`  ${e}`);
}
