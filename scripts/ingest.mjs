// Triggers one ingestion run on a running WrapUp server.
// Usage: npm run ingest            (http://localhost:3000)
//        npm run ingest -- https://your-deployment.example
// Reads CRON_SECRET from .env.local (via node --env-file).

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const secret = process.env.CRON_SECRET?.trim().replace(/^"|"$/g, "");
if (!secret) {
  console.error("CRON_SECRET is missing from .env.local");
  process.exit(1);
}

const started = Date.now();
let res;
try {
  res = await fetch(`${base}/api/ingest`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
} catch (error) {
  console.error(`Couldn't reach ${base}. Is the dev server running (npm run dev)?\n${error.message}`);
  process.exit(1);
}
const body = await res.json().catch(() => ({}));

if (!body.ok) {
  console.error(`Ingestion did not run (HTTP ${res.status}): ${body.error ?? JSON.stringify(body)}`);
  process.exit(1);
}

console.log(
  `Run ${body.status} in ${((Date.now() - started) / 1000).toFixed(1)}s: ` +
    `${body.inserted} new, ${body.duplicates} duplicates, ${body.rejected} rejected, ` +
    `${body.itemsSeen} items from ${body.sourcesOk} sources (${body.sourcesFailed} failed)`,
);
for (const s of body.sources) {
  const rejected = Object.entries(s.rejected).map(([k, v]) => `${k}:${v}`).join(" ");
  console.log(
    `  ${s.status.padEnd(12)} ${s.slug.padEnd(20)} items=${String(s.items).padEnd(3)} new=${String(s.inserted).padEnd(3)} dup=${String(s.duplicates).padEnd(3)} ${rejected}${s.error ? `  error: ${s.error}` : ""}`,
  );
}
