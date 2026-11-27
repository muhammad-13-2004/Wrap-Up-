import type { Coverage, Language, ReadingDepth } from "@/lib/content/preferences";

export type Subtopic = { slug: string; name: string };

export type InterestNode = {
  slug: string;
  name: string;
  nameUr: string | null;
  description: string | null;
  subtopics: Subtopic[];
};

export type UserPreferences = {
  coverage: Coverage;
  region: string | null;
  language: Language;
  readingDepth: ReadingDepth;
  /** "HH:MM" in the user's own timezone. */
  editionTime: string;
  timezone: string;
  onboardingStep: number;
  /** Followed interest slugs (topics and subtopics). */
  interests: string[];
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  coverage: "both",
  region: null,
  language: "en",
  readingDepth: "balanced",
  editionTime: "07:00",
  timezone: "Asia/Karachi",
  onboardingStep: 1,
  interests: [],
};

export type PreferenceResult = { ok: true; redirectTo?: string; nextStep?: number } | { ok: false; error: string };
