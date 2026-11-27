import { describe, expect, it } from "vitest";
import { isDue, localMinutes } from "../scheduled";
import { editionDate, preferencesHash } from "../service";
import { DEFAULT_PREFERENCES } from "@/lib/preferences/types";

describe("scheduling helpers", () => {
  // 2026-11-28 02:10 UTC = 07:10 in Karachi (UTC+5)
  const now = new Date("2026-11-28T02:10:00Z");

  it("reads local time in the reader's timezone", () => {
    expect(localMinutes("Asia/Karachi", now)).toBe(7 * 60 + 10);
    expect(localMinutes("Not/AZone", now)).toBeNull();
  });

  it("is due within the hour after the chosen edition time", () => {
    expect(isDue("07:00", "Asia/Karachi", now)).toBe(true);
    expect(isDue("07:00:00", "Asia/Karachi", now)).toBe(true);
    expect(isDue("08:00", "Asia/Karachi", now)).toBe(false);
    expect(isDue("06:00", "Asia/Karachi", now)).toBe(false);
  });

  it("handles the window across midnight", () => {
    const lateNight = new Date("2026-11-28T19:20:00Z"); // 00:20 Karachi
    expect(isDue("23:30", "Asia/Karachi", lateNight)).toBe(true);
  });

  it("uses the reader's local date for the edition", () => {
    const utcEvening = new Date("2026-11-27T20:30:00Z"); // already the 28th in Karachi
    expect(editionDate("Asia/Karachi", utcEvening)).toBe("2026-11-28");
    expect(editionDate("America/New_York", utcEvening)).toBe("2026-11-27");
  });
});

describe("preferencesHash", () => {
  it("ignores interest order but changes when content changes", () => {
    const a = preferencesHash({ ...DEFAULT_PREFERENCES, interests: ["sports", "business"] });
    const b = preferencesHash({ ...DEFAULT_PREFERENCES, interests: ["business", "sports"] });
    const c = preferencesHash({ ...DEFAULT_PREFERENCES, interests: ["business"] });
    const d = preferencesHash({ ...DEFAULT_PREFERENCES, interests: ["business", "sports"], language: "ur" });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toBe(d);
  });

  it("ignores edition time (it changes delivery, not content)", () => {
    expect(preferencesHash({ ...DEFAULT_PREFERENCES, editionTime: "06:00" })).toBe(preferencesHash({ ...DEFAULT_PREFERENCES, editionTime: "09:00" }));
  });
});
