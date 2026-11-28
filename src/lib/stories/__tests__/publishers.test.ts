import { describe, expect, it } from "vitest";
import { SOURCES } from "@/lib/ingestion/sources";
import { listPublishers } from "../publishers";

describe("listPublishers", () => {
  const list = listPublishers();

  it("lists each publisher once", () => {
    const names = list.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("only includes publishers with an enabled feed", () => {
    for (const p of list) expect(SOURCES.some((s) => s.publisher === p.name && s.enabled), p.name).toBe(true);
    const disabledOnly = SOURCES.filter((s) => !s.enabled && !SOURCES.some((o) => o.enabled && o.publisher === s.publisher));
    for (const s of disabledOnly) expect(list.some((p) => p.name === s.publisher), s.publisher).toBe(false);
  });

  it("includes both Urdu and English publishers", () => {
    expect(list.some((p) => p.language === "ur")).toBe(true);
    expect(list.some((p) => p.language === "en")).toBe(true);
  });
});
