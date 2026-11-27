/**
 * Editorial categories shown on the landing page. Slugs match the interest
 * slugs used by onboarding so a category link can pre-select an interest.
 */
export type Tone = "yellow" | "coral" | "teal" | "purple";

export type LandingCategory = {
  slug: string;
  name: string;
  urdu: string;
  blurb: string;
  tone: Tone;
};

export const LANDING_CATEGORIES: LandingCategory[] = [
  {
    slug: "technology",
    name: "Technology",
    urdu: "ٹیکنالوجی",
    blurb: "AI, software, devices and the companies building them.",
    tone: "teal",
  },
  {
    slug: "business",
    name: "Business",
    urdu: "کاروبار",
    blurb: "Markets, companies, the economy and your money.",
    tone: "yellow",
  },
  {
    slug: "politics",
    name: "Politics",
    urdu: "سیاست",
    blurb: "Parliament, policy and the decisions shaping public life.",
    tone: "coral",
  },
  {
    slug: "science",
    name: "Science",
    urdu: "سائنس",
    blurb: "Discoveries, space, climate research and medicine.",
    tone: "purple",
  },
  {
    slug: "startups",
    name: "Startups",
    urdu: "اسٹارٹ اپس",
    blurb: "Founders, funding and new ideas taking shape.",
    tone: "yellow",
  },
  {
    slug: "culture",
    name: "Culture",
    urdu: "ثقافت",
    blurb: "Books, film, music, art and the talk around them.",
    tone: "coral",
  },
  {
    slug: "sports",
    name: "Sports",
    urdu: "کھیل",
    blurb: "Cricket, football and the results worth knowing.",
    tone: "teal",
  },
  {
    slug: "world-affairs",
    name: "World",
    urdu: "دنیا",
    blurb: "International affairs and developments across borders.",
    tone: "purple",
  },
];

export function findLandingCategory(slug: string | null | undefined) {
  if (!slug) return undefined;
  return LANDING_CATEGORIES.find((c) => c.slug === slug);
}

/** Background + readable text colour for each tone. */
export const TONE_SURFACE: Record<Tone, string> = {
  yellow: "bg-yellow text-ink",
  coral: "bg-coral text-ink",
  teal: "bg-teal text-ink",
  purple: "bg-purple text-paper",
};
