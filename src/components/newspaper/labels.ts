import type { Tone } from "@/lib/content/categories";
import { toneForIndex } from "@/lib/content/preferences";

/** Fixed newspaper labels in both languages. */
export const LABELS = {
  en: {
    edition: (weekday: string) => `Your ${weekday} Edition`,
    tagline: "Here's what matters to you today.",
    lead: "Lead story",
    briefing: "Today's briefing",
    mustKnow: "Must know",
    mustKnowNote: "Major stories outside your interests",
    reportedBy: "Reported by",
    more: (n: number) => `+ ${n} more`,
    readAt: (p: string) => `Read at ${p}`,
    fullStory: "Full story",
    whyItMatters: "Why it matters",
    whatHappened: "What happened",
    takeaways: "Key takeaways",
    unknowns: "Still unclear",
    notSummarised: "Not yet summarised · headline as published",
    why: "Why you're seeing this",
    pakistan: "Pakistan Today",
    global: "Global Developments",
    moreSection: "More from your sources",
    topicSection: (name: string) => `Your ${name} briefing`,
    minRead: (n: number) => `${n} min read`,
    stories: (n: number) => `${n} ${n === 1 ? "story" : "stories"}`,
    sources: (n: number) => `${n} ${n === 1 ? "source" : "sources"}`,
    tapForDetails: "Click for details",
    swipeHint: "Swipe to move",
    prevCard: "Previous",
    nextCard: "Next",
    caughtUp: "All caught up",
    caughtUpNote: "You've gone through every story in today's edition.",
    startOver: "Start over",
    closeDetails: "Close details",
    upNext: "Up next",
    keyboardHint: "Use ← → keys or drag cards",
  },
  ur: {
    edition: (weekday: string) => `آپ کا ${weekday} ایڈیشن`,
    tagline: "آج آپ کے لیے اہم خبریں یہ ہیں۔",
    lead: "اہم ترین خبر",
    briefing: "آج کی بریفنگ",
    mustKnow: "ضرور جانیں",
    mustKnowNote: "آپ کی دلچسپیوں سے باہر بڑی خبریں",
    reportedBy: "رپورٹ:",
    more: (n: number) => `+ مزید ${n}`,
    readAt: (p: string) => `${p} پر پڑھیں`,
    fullStory: "پوری خبر",
    whyItMatters: "یہ کیوں اہم ہے",
    whatHappened: "کیا ہوا",
    takeaways: "اہم نکات",
    unknowns: "ابھی واضح نہیں",
    notSummarised: "ابھی خلاصہ نہیں بنا · اصل سرخی",
    why: "یہ خبر آپ کو کیوں دکھائی گئی",
    pakistan: "پاکستان آج",
    global: "عالمی خبریں",
    moreSection: "آپ کے ذرائع سے مزید",
    topicSection: (name: string) => `آپ کی ${name} بریفنگ`,
    minRead: (n: number) => `${n} منٹ`,
    stories: (n: number) => `${n} خبریں`,
    sources: (n: number) => `${n} ذرائع`,
    tapForDetails: "تفصیلات کے لیے کلک کریں",
    swipeHint: "آگے بڑھنے کے لیے سوائپ کریں",
    prevCard: "پچھلی خبر",
    nextCard: "اگلی خبر",
    caughtUp: "آج کی تمام خبریں مکمل",
    caughtUpNote: "آپ نے آج کے ایڈیشن کی تمام خبریں دیکھ لی ہیں۔",
    startOver: "دوبارہ شروع کریں",
    closeDetails: "بند کریں",
    upNext: "اگلی خبریں",
    keyboardHint: "تیر کے بٹن ← → یا سوائپ استعمال کریں",
  },
} as const;

export type Lang = keyof typeof LABELS;

const TAG: Record<Tone, string> = {
  yellow: "bg-yellow text-ink",
  coral: "bg-coral text-ink",
  teal: "bg-teal text-ink",
  purple: "bg-purple text-paper",
};

/** Stable colour per category, matching the order used in onboarding. */
export function categoryTag(category: string | null, order: string[]) {
  if (!category) return "bg-ink text-paper";
  const i = order.indexOf(category);
  return TAG[toneForIndex(i < 0 ? 0 : i)];
}

export type CategoryNames = { order: string[]; en: Record<string, string>; ur: Record<string, string> };

/** Category display names in both languages, from the interests catalogue. */
export function categoryNames(catalog: { slug: string; name: string; nameUr: string | null }[]): CategoryNames {
  return {
    order: catalog.map((t) => t.slug),
    en: Object.fromEntries(catalog.map((t) => [t.slug, t.name])),
    ur: Object.fromEntries(catalog.map((t) => [t.slug, t.nameUr ?? t.name])),
  };
}
