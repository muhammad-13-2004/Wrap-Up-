import { describe, expect, it } from "vitest";
import { resolveSiteUrl } from "../site-url";

describe("resolveSiteUrl", () => {
  it("uses SITE_URL in development", () => {
    expect(resolveSiteUrl({ SITE_URL: "http://localhost:3000" })).toBe("http://localhost:3000");
  });

  it("uses SITE_URL in production, trimming quotes, paths and trailing slashes", () => {
    const env = { SITE_URL: '"https://wrapup.vercel.app/"', VERCEL_ENV: "production" };
    expect(resolveSiteUrl(env)).toBe("https://wrapup.vercel.app");
    expect(resolveSiteUrl({ SITE_URL: "https://wrapup.vercel.app/some/path" })).toBe("https://wrapup.vercel.app");
  });

  it("still honours the older NEXT_PUBLIC_SITE_URL", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://news.example.com" })).toBe("https://news.example.com");
    expect(resolveSiteUrl({ SITE_URL: "https://a.example.com", NEXT_PUBLIC_SITE_URL: "https://b.example.com" })).toBe("https://a.example.com");
  });

  it("never sends localhost links from a Vercel deployment", () => {
    const env = { SITE_URL: "http://localhost:3000", VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "wrapup.vercel.app" };
    expect(resolveSiteUrl(env)).toBe("https://wrapup.vercel.app");
  });

  it("falls back to Vercel's own addresses when SITE_URL isn't set", () => {
    expect(resolveSiteUrl({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "wrapup.vercel.app", VERCEL_URL: "wrapup-abc123.vercel.app" })).toBe(
      "https://wrapup.vercel.app",
    );
    expect(resolveSiteUrl({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "wrapup-git-feature.vercel.app", VERCEL_URL: "wrapup-abc123.vercel.app" })).toBe(
      "https://wrapup-git-feature.vercel.app",
    );
  });

  it("uses the request's origin or host otherwise", () => {
    expect(resolveSiteUrl({}, { origin: "https://staging.example.com" })).toBe("https://staging.example.com");
    expect(resolveSiteUrl({}, { host: "localhost:3001" })).toBe("http://localhost:3001");
    expect(resolveSiteUrl({}, { host: "wrapup.example.com", proto: "https" })).toBe("https://wrapup.example.com");
  });

  it("ignores junk values and defaults to localhost", () => {
    expect(resolveSiteUrl({ SITE_URL: "javascript:alert(1)" })).toBe("http://localhost:3000");
    expect(resolveSiteUrl({ SITE_URL: "   " })).toBe("http://localhost:3000");
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
  });
});
