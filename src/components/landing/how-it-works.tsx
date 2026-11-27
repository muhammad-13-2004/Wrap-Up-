"use client";

import { useRef } from "react";
import { Check, Sun } from "lucide-react";
import { EditionDate } from "@/components/brand/edition-date";
import { gsap } from "@/lib/animation/gsap";
import { ease, revealWords, riseIn, useEditorialMotion } from "@/lib/animation/motion";
import { cn } from "@/lib/utils";

const INTERESTS = [
  { label: "Technology", on: true },
  { label: "AI", on: true },
  { label: "Health" },
  { label: "Business" },
  { label: "Cricket", on: true },
  { label: "Science" },
  { label: "Pakistan", on: true },
  { label: "Culture" },
];

function ChooseArt() {
  return (
    <div className="flex flex-wrap gap-2">
      {INTERESTS.map((c) => (
        <span
          key={c.label}
          data-art-item
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold",
            c.on ? "bg-ink text-paper" : "bg-paper/70 text-ink",
          )}
        >
          {c.on && <Check className="size-3.5 text-yellow" strokeWidth={3} />}
          {c.label}
        </span>
      ))}
    </div>
  );
}

const STRIPS = [
  { tone: "bg-coral", w: "82%", rotate: "-6deg", x: "-14%" },
  { tone: "bg-yellow", w: "92%", rotate: "4deg", x: "12%" },
  { tone: "bg-purple", w: "74%", rotate: "-3deg", x: "-6%" },
  { tone: "bg-ink", w: "88%", rotate: "7deg", x: "16%" },
];

function CurateArt() {
  return (
    <div className="space-y-2.5">
      {STRIPS.map((s, i) => (
        <div
          key={i}
          data-strip
          data-rotate={s.rotate}
          data-x={s.x}
          className="flex items-center gap-3 rounded-xl bg-paper px-3 py-3 shadow-[0_8px_20px_-14px_rgb(23_23_23/0.6)]"
        >
          <span className={cn("size-7 shrink-0 rounded-md", s.tone)} />
          <span className="block flex-1 space-y-1.5">
            <span className="block h-2 rounded-full bg-ink" style={{ width: s.w }} />
            <span className="block h-1.5 w-1/2 rounded-full bg-ink/20" />
          </span>
          <span className="kicker text-muted">{i + 1}</span>
        </div>
      ))}
    </div>
  );
}

function ReadArt() {
  return (
    <div data-art-item className="relative w-full max-w-sm rounded-xl bg-paper p-4 text-ink shadow-[0_20px_40px_-24px_rgb(0_0_0/0.6)]">
      <div className="flex items-center justify-between text-[0.6rem] font-extrabold uppercase tracking-[0.14em] text-muted">
        <span className="flex items-center gap-1">
          <Sun className="size-3" /> Good morning
        </span>
        <span>Your edition</span>
      </div>
      <p className="display mt-2 text-[1.7rem] leading-none">
        Your <EditionDate format="weekday" fallback="Daily" /> Edition
      </p>
      <p className="mt-1 text-xs text-muted">Here&apos;s what matters to you today.</p>
      <div className="mt-3 grid grid-cols-3 gap-2 border-t-2 border-ink pt-3">
        <span className="col-span-2 h-14 rounded-md bg-teal halftone-fine text-ink/25" />
        <span className="space-y-1.5">
          <span className="block h-1.5 rounded-full bg-ink" />
          <span className="block h-1.5 w-4/5 rounded-full bg-ink" />
          <span className="block h-1 w-full rounded-full bg-ink/20" />
          <span className="block h-1 w-3/5 rounded-full bg-ink/20" />
        </span>
      </div>
    </div>
  );
}

const STEPS = [
  {
    n: "01",
    title: "Choose what matters",
    body: "Pick from fifteen interests, from AI and startups to cricket and culture. Add your city, choose Pakistan, global or both, and read in English or Urdu.",
    tone: "bg-yellow text-ink",
    offset: "",
    Art: ChooseArt,
  },
  {
    n: "02",
    title: "We curate your edition",
    body: "We read real publishers, group articles about the same event into one story, and rank what matters most to you, so one event shows up once.",
    tone: "bg-teal text-ink",
    offset: "lg:mt-20",
    Art: CurateArt,
  },
  {
    n: "03",
    title: "Read your daily WrapUp",
    body: "Open a newspaper built for you: a lead story, a short briefing, a section for each interest, and the original sources one tap away.",
    tone: "bg-purple text-paper",
    offset: "md:col-span-2 lg:col-span-1 lg:mt-10",
    Art: ReadArt,
  },
];

export function HowItWorks() {
  const ref = useRef<HTMLElement>(null);

  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    const heading = q("[data-how-title]")[0];
    revealWords(heading, {
      scrollTrigger: { trigger: heading, start: "top 85%", once: true },
    });
    riseIn(q("[data-how-lead]"), root);

    q("[data-step]").forEach((step, i) => {
      gsap.fromTo(step, { y: 120, rotate: i === 1 ? 4 : -4, autoAlpha: 0 }, {
        y: 0,
        rotate: 0,
        autoAlpha: 1,
        duration: 1.1,
        ease: ease.expo,
        delay: i * 0.08,
        scrollTrigger: { trigger: step, start: "top 90%", once: true },
      });
      const items = step.querySelectorAll("[data-art-item]");
      if (items.length) {
        gsap.fromTo(items, { scale: 0.6, autoAlpha: 0 }, {
          scale: 1,
          autoAlpha: 1,
          stagger: 0.06,
          duration: 0.5,
          ease: ease.back,
          scrollTrigger: { trigger: step, start: "top 70%", once: true },
        });
      }
    });

    // Strips start scattered and settle into a ranked stack.
    q("[data-strip]").forEach((strip, i) => {
      gsap.fromTo(strip, { rotate: strip.dataset.rotate, x: strip.dataset.x }, {
        rotate: 0,
        x: 0,
        duration: 1.1,
        ease: ease.expo,
        delay: 0.2 + i * 0.1,
        scrollTrigger: { trigger: strip, start: "top 85%", once: true },
      });
    });
  });

  return (
    <section ref={ref} id="how" className="overflow-x-clip bg-paper py-24 md:py-32">
      <div className="wrap">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-8">
            <p className="kicker text-coral-deep">How it works</p>
            <h2 data-how-title data-intro className="display mt-4 text-[clamp(2.6rem,6.4vw,5.6rem)]">
              Three steps to a paper that&apos;s <em className="font-[440]">yours.</em>
            </h2>
          </div>
          <p data-how-lead className="text-lg leading-relaxed text-ink/70 md:col-span-4">
            No endless feed. Tell WrapUp what you care about once, and change
            it whenever you like.
          </p>
        </div>

        <ol className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {STEPS.map(({ n, title, body, tone, offset, Art }) => (
            <li
              key={n}
              data-step
              className={cn("flex min-h-[26rem] flex-col lg:min-h-[30rem] justify-between gap-10 rounded-[2rem] p-7 lg:p-9", tone, offset)}
            >
              <div className="flex items-start justify-between">
                <span className="display numeral-outline text-[5.5rem] leading-none">{n}</span>
              </div>
              <Art />
              <div>
                <h3 className="display text-[2.1rem] leading-[0.98]">{title}</h3>
                <p className="mt-3 text-[0.98rem] leading-relaxed opacity-80">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
