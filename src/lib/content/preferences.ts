import type { Tone } from "./categories";

/** Option lists shared by onboarding, /preferences and server validation. */

export const COVERAGE_OPTIONS = [
  {
    value: "pakistan",
    label: "Pakistan",
    urdu: "پاکستان",
    body: "National news and what's happening in your city or province.",
    tone: "teal",
  },
  {
    value: "global",
    label: "Global",
    urdu: "عالمی",
    body: "World news and international developments, wherever they happen.",
    tone: "purple",
  },
  {
    value: "both",
    label: "Pakistan + Global",
    urdu: "دونوں",
    body: "Home first, with the world's biggest stories alongside.",
    tone: "yellow",
  },
] as const satisfies readonly { value: string; label: string; urdu: string; body: string; tone: Tone }[];

export type Coverage = (typeof COVERAGE_OPTIONS)[number]["value"];

export const PAKISTAN_REGIONS = [
  "Karachi",
  "Lahore",
  "Islamabad",
  "Rawalpindi",
  "Peshawar",
  "Quetta",
  "Faisalabad",
  "Multan",
  "Hyderabad",
  "Sialkot",
  "Gujranwala",
  "Gilgit-Baltistan",
  "Azad Kashmir",
] as const;

export const WORLD_REGIONS = [
  "South Asia",
  "Middle East",
  "Europe",
  "North America",
  "East Asia",
  "Africa",
  "Latin America",
] as const;

/** Which region list applies to a coverage choice. */
export function regionsFor(coverage: Coverage): readonly string[] {
  return coverage === "global" ? WORLD_REGIONS : PAKISTAN_REGIONS;
}

export const LANGUAGE_OPTIONS = [
  { value: "en", label: "English", native: "English", body: "Headlines and summaries in English.", tone: "yellow" },
  { value: "ur", label: "Urdu", native: "اردو", body: "سرخیاں اور خلاصے اردو میں۔", tone: "teal" },
] as const satisfies readonly { value: string; label: string; native: string; body: string; tone: Tone }[];

export type Language = (typeof LANGUAGE_OPTIONS)[number]["value"];

export const DEPTH_OPTIONS = [
  {
    value: "quick",
    label: "Quick read",
    body: "Headlines with a two-line summary. Done in a few minutes.",
    tone: "yellow",
  },
  {
    value: "balanced",
    label: "Balanced",
    body: "A short summary plus why each story matters.",
    tone: "coral",
  },
  {
    value: "in_depth",
    label: "In-depth",
    body: "Full briefings: what happened, key takeaways and what's still unclear.",
    tone: "purple",
  },
] as const satisfies readonly { value: string; label: string; body: string; tone: Tone }[];

export type ReadingDepth = (typeof DEPTH_OPTIONS)[number]["value"];

/** Half-hour edition times from 05:00 to 22:00. */
export const EDITION_TIMES: string[] = Array.from({ length: (22 - 5) * 2 + 1 }, (_, i) => {
  const minutes = 5 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`;
});

export function formatEditionTime(value: string) {
  const [h, m] = value.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Colour for each top-level interest; cycles through the palette. */
const INTEREST_TONE_CYCLE: Tone[] = ["teal", "coral", "yellow", "purple"];
export function toneForIndex(index: number): Tone {
  return INTEREST_TONE_CYCLE[index % INTEREST_TONE_CYCLE.length];
}

export const ONBOARDING_STEPS = [
  { step: 1, label: "Welcome" },
  { step: 2, label: "Interests" },
  { step: 3, label: "Coverage" },
  { step: 4, label: "Language" },
  { step: 5, label: "Reading" },
  { step: 6, label: "Preview" },
] as const;

export const MAX_INTERESTS = 40;
