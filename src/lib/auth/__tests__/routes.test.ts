import { describe, expect, it } from "vitest";
import { isGuestOnlyPath, isProtectedPath, landingPathFor, safeNextPath } from "../routes";

describe("safeNextPath", () => {
  it("accepts same-site relative paths", () => {
    expect(safeNextPath("/preferences")).toBe("/preferences");
    expect(safeNextPath("/onboarding?interest=technology")).toBe("/onboarding?interest=technology");
  });
  it("rejects off-site and protocol-relative redirects", () => {
    expect(safeNextPath("https://evil.example")).toBeNull();
    expect(safeNextPath("//evil.example")).toBeNull();
    expect(safeNextPath("/\\evil.example")).toBeNull();
  });
  it("rejects guest-only pages and empty values", () => {
    expect(safeNextPath("/login")).toBeNull();
    expect(safeNextPath("/signup?x=1")).toBeNull();
    expect(safeNextPath(null)).toBeNull();
  });
});

describe("route groups", () => {
  it("knows which paths need a user", () => {
    expect(isProtectedPath("/newspaper")).toBe(true);
    expect(isProtectedPath("/preferences/account")).toBe(true);
    expect(isProtectedPath("/newspapers")).toBe(false);
    expect(isProtectedPath("/")).toBe(false);
  });
  it("knows which paths are for guests only", () => {
    expect(isGuestOnlyPath("/login")).toBe(true);
    expect(isGuestOnlyPath("/forgot-password")).toBe(false);
  });
});

describe("landingPathFor", () => {
  it("sends users who haven't onboarded to onboarding, whatever next says", () => {
    expect(landingPathFor(false, "/preferences")).toBe("/onboarding");
  });
  it("honours a safe next path for onboarded users", () => {
    expect(landingPathFor(true, "/preferences")).toBe("/preferences");
    expect(landingPathFor(true, "https://evil.example")).toBe("/newspaper");
  });
});
