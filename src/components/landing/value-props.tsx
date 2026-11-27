"use client";

import { useRef } from "react";
import { gsap } from "@/lib/animation/gsap";
import { ease, revealWords, useEditorialMotion } from "@/lib/animation/motion";

const VALUES = [
  {
    title: "Less noise.",
    body: "One story per event, not ten near-identical headlines. Coverage from different publishers is grouped together.",
  },
  {
    title: "More relevant news.",
    body: "Your interests, your region and your language decide what leads your paper. A small Must Know section keeps you aware of the big stories.",
  },
  {
    title: "Understand the story quickly.",
    body: "Each story explains what happened, why it matters and what is still unclear, in plain language. What sources report is kept apart from what is confirmed.",
  },
  {
    title: "Explore original sources.",
    body: "Every story links to the publishers who reported it, so you can read the full coverage where it was published.",
  },
];

export function ValueProps() {
  const ref = useRef<HTMLElement>(null);

  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    const heading = q("[data-about-title]")[0];
    revealWords(heading, { scrollTrigger: { trigger: heading, start: "top 85%", once: true } });

    q("[data-value]").forEach((item) => {
      const rule = item.querySelector("[data-rule]");
      const parts = item.querySelectorAll("[data-part]");
      const tl = gsap.timeline({
        scrollTrigger: { trigger: item, start: "top 85%", once: true },
      });
      tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: 0.9, ease: ease.expo }).fromTo(
        parts,
        { y: 30, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.08, ease: ease.out },
        0.15,
      );
    });
  });

  return (
    <section ref={ref} id="about" className="relative overflow-hidden bg-coral py-24 text-ink md:py-32">
      <div aria-hidden className="halftone absolute -right-24 -top-24 size-[26rem] rounded-full text-ink/15" />
      <div className="wrap relative grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <p className="kicker">About WrapUp</p>
            <h2 data-about-title data-intro className="display mt-4 text-[clamp(2.6rem,5.6vw,5rem)]">
              A newspaper that respects your <em className="font-[440]">morning.</em>
            </h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-ink/80">
              WrapUp doesn&apos;t publish its own reporting. We bring together
              what publishers report, explain it plainly, and always send you
              back to the original source.
            </p>
          </div>
        </div>

        <ol className="lg:col-span-7">
          {VALUES.map((v, i) => (
            <li key={v.title} data-value className="relative pb-10 pt-8 last:pb-0">
              <span data-rule aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-ink" />
              <div className="grid gap-4 sm:grid-cols-[4rem_1fr]">
                <span data-part className="kicker pt-3 tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 data-part className="display text-[clamp(2rem,4.2vw,3.4rem)]">
                    {v.title}
                  </h3>
                  <p data-part className="mt-4 max-w-xl text-[1.05rem] leading-relaxed text-ink/80">
                    {v.body}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
