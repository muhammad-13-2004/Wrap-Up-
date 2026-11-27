# WrapUp

**Your world. Your news. Your WrapUp.**

WrapUp is a personalized digital newspaper. Readers choose their interests,
region (Pakistan, global or both) and language (English or Urdu), and get a
daily edition built around them, with every story linked to its original
publishers.

## Status

| Stage | Scope | State |
| --- | --- | --- |
| 1 | Design system, landing page, auth screens (UI) | Done |
| 2 | Real Supabase Auth (signup, verification, login, reset, protected routes) | Next |
| 3 | Onboarding and preferences saved in Supabase | Planned |
| 4+ | RSS ingestion, AI summaries, editions, discover, search, saved, PWA | Planned |

The auth forms validate input but are **not connected yet**: submitting shows
an explicit "Sign-in isn't connected yet" message. Nothing is faked. The
landing page's "Today's front page" shows an honest "presses aren't running"
notice until news ingestion exists.

## Stack

- Next.js 16 (App Router, Cache Components), React 19, TypeScript (strict)
- Tailwind CSS v4 with an editorial token set in `src/app/globals.css`
- GSAP + ScrollTrigger + SplitText via `@gsap/react`
- React Hook Form + Zod, Lucide icons
- Fonts: Fraunces (headlines), Manrope (UI and body), Noto Nastaliq Urdu

## Getting started

```bash
npm install
cp .env.example .env.local   # nothing required for Stage 1
npm run dev                  # http://localhost:3000
```

Scripts: `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`.

## Project layout

```
src/
  app/                      routes (landing, (auth)/login|signup|forgot-password)
  components/
    brand/                  logo, stamp, client-side edition date
    site/                   header (desktop + mobile menu), footer, dateline
    landing/                landing page sections
    auth/                   auth shell, forms, illustrations
    ui/                     button styles, form fields, alerts
  lib/
    animation/              GSAP registration + reusable motion helpers
    auth/auth-service.ts    single entry point the forms call (Supabase in Stage 2)
    content/categories.ts   landing categories (slugs match onboarding interests)
    validation/auth.ts      Zod schemas for auth forms
```

## Motion

All decorative motion goes through `useEditorialMotion`
(`src/lib/animation/motion.ts`), which runs inside a GSAP context scoped to the
component, only when `prefers-reduced-motion: no-preference`, and reverts
everything on unmount. Elements marked `data-intro` start hidden only when JS
is running and motion is allowed, so there is no flash and no hidden content
for reduced-motion or no-JS readers.

Scroll entrances use `fromTo` with explicit end values so an element always
settles at rest. GSAP never animates an element that also has a CSS transform
transition, or a node owned by a Suspense-streamed child.
