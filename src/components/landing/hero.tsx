"use client";

import Link from "next/link";
import { useRef } from "react";
import { Check, Globe2, Languages, Sunrise } from "lucide-react";
import { Stamp } from "@/components/brand/stamp";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";
import { gsap } from "@/lib/animation/gsap";
import {
  clipReveal,
  ease,
  revealWords,
  showIntro,
  useEditorialMotion,
} from "@/lib/animation/motion";
import { cn } from "@/lib/utils";
import { HeroPaper } from "./hero-paper";

const CHIPS: { label: string; selected?: boolean; urdu?: boolean; className: string; speed: number }[] = [
  { label: "Artificial Intelligence", selected: true, className: "left-[-4%] top-[14%]", speed: 1.2 },
  { label: "Startups", className: "right-[-2%] top-[4%]", speed: 0.8 },
  { label: "Markets", selected: true, className: "right-[-6%] top-[46%]", speed: 1.4 },
  { label: "Lahore", className: "left-[2%] bottom-[16%]", speed: 1 },
  { label: "اردو", urdu: true, selected: true, className: "right-[10%] bottom-[2%]", speed: 1.6 },
];

export function Hero() {
  const ref = useRef<HTMLElement>(null);

  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    const tl = gsap.timeline({ defaults: { ease: ease.expo } });

    revealWords(q("[data-hero-title]")[0], { delay: 0.15 });

    showIntro(q("[data-intro]"));
    tl.from(q("[data-hero-block]"), { scaleX: 0, transformOrigin: "100% 50%", duration: 1.3 }, 0)
      .from(q("[data-hero-fade]"), { y: 28, autoAlpha: 0, duration: 0.9, stagger: 0.08 }, 0.55)
      .add(clipReveal(q("[data-hero-paper]"), "bottom", { duration: 1.25 }), 0.35)
      .from(q("[data-hero-paper]"), { y: 80, rotate: -9, duration: 1.4 }, 0.35)
      .from(q("[data-chip]"), { scale: 0.4, autoAlpha: 0, duration: 0.7, stagger: 0.09, ease: ease.back }, 1)
      .from(q("[data-hero-stamp]"), { scale: 0, rotate: -120, duration: 1.1, ease: ease.back }, 1.1);

    // Idle float for the interest chips.
    q("[data-chip]").forEach((chip, i) => {
      gsap.to(chip, {
        y: i % 2 ? 10 : -10,
        duration: 2.4 + i * 0.35,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        delay: 1.8,
      });
    });

    // Gentle parallax while scrolling out of the hero.
    const st = { trigger: root, start: "top top", end: "bottom top", scrub: true };
    gsap.to(q("[data-hero-paper-wrap]"), { yPercent: -10, ease: "none", scrollTrigger: st });
    gsap.to(q("[data-hero-block]"), { yPercent: 8, ease: "none", scrollTrigger: st });
    q("[data-chip-wrap]").forEach((el) => {
      const speed = Number(el.dataset.speed ?? 1);
      gsap.to(el, { y: -60 * speed, ease: "none", scrollTrigger: st });
    });
  });

  return (
    <section ref={ref} className="relative overflow-hidden pb-16 pt-6 md:pb-24 lg:pt-10">
      {/* Colour block behind the paper */}
      <div
        data-hero-block
        data-intro
        aria-hidden
        className="absolute bottom-0 right-0 top-[52%] w-full rounded-tl-[3rem] bg-yellow lg:top-0 lg:w-[46%] lg:rounded-bl-[4rem] lg:rounded-tl-none"
      />

      <div className="wrap relative grid items-center gap-14 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <p data-hero-fade data-intro className="kicker inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-paper">
            <span className="size-1.5 rounded-full bg-coral" />
            The personalized daily newspaper
          </p>

          <h1
            data-hero-title
            data-intro
            className="display mt-6 text-[clamp(3.2rem,8.6vw,7.4rem)]"
          >
            The news you care&nbsp;about.{" "}
            <span className="block italic font-[440]" style={{ fontVariationSettings: '"opsz" 144, "SOFT" 100, "WONK" 1' }}>
              Curated for you.
            </span>
          </h1>

          <p data-hero-fade data-intro className="mt-7 max-w-xl text-lg leading-relaxed text-ink/75 md:text-xl">
            Pick your topics, your part of the world and your language. WrapUp
            gathers reporting from real publishers, groups it into clear
            stories, and sets it as a newspaper made around you.
          </p>

          <div data-hero-fade data-intro className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/signup" className={buttonStyles({ size: "lg", withBadge: true })}>
              Build your newspaper
              <ArrowBadge />
            </Link>
            <Link href="/#today" className={buttonStyles({ variant: "outline", size: "lg" })}>
              Explore today&apos;s news
            </Link>
          </div>

          <ul data-hero-fade data-intro className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-ink/70">
            <li className="flex items-center gap-2">
              <Languages className="size-4 text-purple" /> English &amp;{" "}
              <span lang="ur" className="leading-none">اردو</span>
            </li>
            <li className="flex items-center gap-2">
              <Globe2 className="size-4 text-teal-deep" /> Pakistan, global or both
            </li>
            <li className="flex items-center gap-2">
              <Sunrise className="size-4 text-coral-deep" /> A fresh edition every day
            </li>
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[34rem] lg:col-span-5 lg:max-w-none">
          <div data-hero-paper-wrap className="relative px-3 py-10 sm:px-8">
            <div data-hero-paper data-intro className="rotate-[-2.5deg]">
              <HeroPaper />
            </div>

            {CHIPS.map((chip) => (
              <div
                key={chip.label}
                data-chip-wrap
                data-speed={chip.speed}
                className={cn("absolute", chip.className)}
              >
                <span
                  data-chip
                  data-intro
                  lang={chip.urdu ? "ur" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[0.8rem] font-bold shadow-[0_10px_24px_-12px_rgb(23_23_23/0.5)]",
                    chip.selected ? "bg-ink text-paper" : "bg-paper text-ink ring-1 ring-ink/15",
                    chip.urdu && "py-0.5 text-[0.95rem]",
                  )}
                >
                  {chip.selected && <Check className="size-3.5 text-yellow" strokeWidth={3} />}
                  {chip.label}
                </span>
              </div>
            ))}

            <div data-hero-stamp data-intro className="absolute -bottom-6 -left-6 hidden sm:block">
              <Stamp className="size-28" ring="var(--color-purple)" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
