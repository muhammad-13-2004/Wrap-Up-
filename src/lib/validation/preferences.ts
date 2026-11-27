import { z } from "zod";
import {
  EDITION_TIMES,
  MAX_INTERESTS,
  PAKISTAN_REGIONS,
  WORLD_REGIONS,
} from "@/lib/content/preferences";

export const coverageSchema = z.enum(["pakistan", "global", "both"]);
export const languageSchema = z.enum(["en", "ur"]);
export const depthSchema = z.enum(["quick", "balanced", "in_depth"]);

export const interestSlugsSchema = z
  .array(z.string().regex(/^[a-z][a-z-]{1,39}$/))
  .min(1, "Pick at least one interest.")
  .max(MAX_INTERESTS, `Pick ${MAX_INTERESTS} or fewer.`)
  .transform((slugs) => Array.from(new Set(slugs)));

export const editionTimeSchema = z
  .string()
  .refine((v) => EDITION_TIMES.includes(v), "Choose a time from the list.");

export const timezoneSchema = z
  .string()
  .max(64)
  .refine((tz) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Unknown timezone.");

const regionField = z.string().trim().max(60).nullable();

/** Region must belong to the list that matches the coverage choice. */
export const coverageStepSchema = z
  .object({ coverage: coverageSchema, region: regionField })
  .refine(
    ({ coverage, region }) =>
      region === null ||
      (coverage === "global"
        ? (WORLD_REGIONS as readonly string[]).includes(region)
        : (PAKISTAN_REGIONS as readonly string[]).includes(region)),
    { path: ["region"], message: "Choose a place from the list." },
  );

export const readingStepSchema = z.object({
  readingDepth: depthSchema,
  editionTime: editionTimeSchema,
  timezone: timezoneSchema,
});

/** One payload per onboarding step; the step number says what's being saved. */
export const onboardingStepSchema = z.discriminatedUnion("step", [
  z.object({ step: z.literal(1) }),
  z.object({ step: z.literal(2), interests: interestSlugsSchema }),
  z.object({ step: z.literal(3), coverage: coverageSchema, region: regionField }),
  z.object({ step: z.literal(4), language: languageSchema }),
  z.object({ step: z.literal(5), readingDepth: depthSchema, editionTime: editionTimeSchema, timezone: timezoneSchema }),
]);

export type OnboardingStepInput = z.input<typeof onboardingStepSchema>;

/** Everything on /preferences, saved together. */
export const preferencesFormSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your name.").max(80, "Keep your name under 80 characters."),
    interests: interestSlugsSchema,
    coverage: coverageSchema,
    region: regionField,
    language: languageSchema,
    readingDepth: depthSchema,
    editionTime: editionTimeSchema,
    timezone: timezoneSchema,
  })
  .superRefine((v, ctx) => {
    const ok = coverageStepSchema.safeParse({ coverage: v.coverage, region: v.region });
    if (!ok.success) ctx.addIssue({ code: "custom", path: ["region"], message: "Choose a place from the list." });
  });

export type PreferencesFormInput = z.input<typeof preferencesFormSchema>;
