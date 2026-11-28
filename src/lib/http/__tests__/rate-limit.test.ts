import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { limitKey, memoryHit, rateLimit, resetMemoryLimits } from "../rate-limit";

describe("memoryHit (fixed window)", () => {
  beforeEach(() => resetMemoryLimits());

  it("counts hits inside a window and restarts after it", () => {
    expect(memoryHit("k", 60, 0).hits).toBe(1);
    expect(memoryHit("k", 60, 1_000).hits).toBe(2);
    expect(memoryHit("k", 60, 59_999).hits).toBe(3);
    const fresh = memoryHit("k", 60, 60_000);
    expect(fresh.hits).toBe(1);
    expect(fresh.resetsAt).toBe(120_000);
  });

  it("keeps keys separate", () => {
    memoryHit("a", 60, 0);
    memoryHit("a", 60, 0);
    expect(memoryHit("b", 60, 0).hits).toBe(1);
  });
});

describe("limitKey", () => {
  it("is namespaced, hashed, and never contains the raw IP or email", () => {
    const key = limitKey({ name: "sign-in" }, "203.0.113.7", "Reader@Example.com");
    expect(key).toMatch(/^sign-in:[0-9a-f]{32}$/);
    expect(key).not.toContain("203.0.113.7");
    expect(key.toLowerCase()).not.toContain("reader");
  });

  it("is stable, case-insensitive for emails, and different per input", () => {
    const a = limitKey({ name: "x" }, "1.1.1.1", "a@b.com");
    expect(limitKey({ name: "x" }, "1.1.1.1", "A@B.COM")).toBe(a);
    expect(limitKey({ name: "x" }, "1.1.1.2", "a@b.com")).not.toBe(a);
    expect(limitKey({ name: "y" }, "1.1.1.1", "a@b.com")).not.toBe(a);
  });
});

describe("rateLimit without the database", () => {
  beforeEach(() => {
    resetMemoryLimits();
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("falls back to memory, allows up to the limit, then refuses with a wait time", async () => {
    const rule = { name: "test", limit: 3, windowSec: 600 };
    for (let i = 0; i < 3; i += 1) expect((await rateLimit(rule, "reader-1")).ok).toBe(true);
    const blocked = await rateLimit(rule, "reader-1");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.retryAfterSec).toBeGreaterThan(500);
      expect(blocked.message).toMatch(/wait 10 minutes/);
    }
    expect((await rateLimit(rule, "reader-2")).ok).toBe(true);
  });
});
