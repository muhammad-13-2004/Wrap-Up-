/** Small vector helpers for embeddings. Pure and unit-tested. */

export function dot(a: number[], b: number[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function norm(a: number[]) {
  return Math.sqrt(dot(a, a));
}

export function normalize(a: number[]): number[] {
  const n = norm(a);
  return n === 0 ? a.slice() : a.map((x) => x / n);
}

export function cosine(a: number[], b: number[]) {
  const d = norm(a) * norm(b);
  return d === 0 ? 0 : dot(a, b) / d;
}

/**
 * Running mean of member embeddings, re-normalised, used as a story's
 * "centre of meaning". `count` is the number of members before adding `next`.
 */
export function addToCentroid(centroid: number[], count: number, next: number[]): number[] {
  if (count <= 0) return normalize(next);
  const merged = centroid.map((x, i) => (x * count + next[i]) / (count + 1));
  return normalize(merged);
}

/** pgvector text format: "[0.1,0.2,...]". */
export function toPgVector(v: number[]): string {
  return `[${v.map((x) => (Number.isFinite(x) ? Number(x.toFixed(6)) : 0)).join(",")}]`;
}

export function fromPgVector(value: unknown): number[] | null {
  if (Array.isArray(value)) return value.map(Number);
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(Number) : null;
  } catch {
    return null;
  }
}
