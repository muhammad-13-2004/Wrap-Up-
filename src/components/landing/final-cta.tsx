"use client";

import Link from "next/link";
import { useRef } from "react";
import { Stamp } from "@/components/brand/stamp";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";
import { gsap } from "@/lib/animation/gsap";
import { ease, revealWords, useEditorialMotion } from "@/lib/animation/motion";

export function FinalCta() {
  const ref = useRef<HTMLElement>(null);

  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    const heading = q("[data-cta-title]")[0];
    revealWords(heading, {
      stagger: 0.08,
      scrollTrigger: { trigger: heading, start: "top 80%", once: true },
    });
    gsap.fromTo(q("[data-cta-part]"), { y: 30, autoAlpha: 0 }, {
      y: 0,
      autoAlpha: 1,
      duration: 0.8,
      stagger: 0.1,
      ease: ease.out,
      scrollTrigger: { trigger: heading, start: "top 65%", once: true },
    });
    gsap.fromTo(q("[data-cta-stamp]"), { scale: 0, rotate: -90 }, {
      scale: 1,
      rotate: 0,
      duration: 1,
      ease: ease.back,
      scrollTrigger: { trigger: root, start: "top 60%", once: true },
    });
  });

  return (
    <section ref={ref} className="relative overflow-hidden bg-yellow py-24 md:py-36">
      <div className="wrap relative">
        <div data-cta-stamp className="absolute right-4 top-0 hidden md:block lg:right-10">
          <Stamp className="size-36" />
        </div>
        <h2 data-cta-title data-intro className="display max-w-5xl text-[clamp(3rem,9vw,8.4rem)]">
          Your world. Your news. <em className="font-[440]">Your WrapUp.</em>
        </h2>
        <p data-cta-part lang="ur" dir="rtl" className="mt-6 text-[clamp(1.4rem,3vw,2.2rem)]">
          آپ کی دنیا۔ آپ کی خبریں۔ آپ کا ریپ اپ۔
        </p>
        <div data-cta-part className="mt-10 flex flex-wrap items-center gap-3">
          <Link href="/signup" className={buttonStyles({ size: "lg", withBadge: true })}>
            Create your newspaper
            <ArrowBadge />
          </Link>
          <Link href="/login" className={buttonStyles({ variant: "ghost", size: "lg" })}>
            I already have an account
          </Link>
        </div>
      </div>
    </section>
  );
}
