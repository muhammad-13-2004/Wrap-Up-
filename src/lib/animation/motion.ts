"use client";

import type { RefObject } from "react";
import { gsap, SplitText, useGSAP } from "./gsap";

/** Media query for readers who accept motion. All decorative motion lives behind it. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const MOTION_REDUCED = "(prefers-reduced-motion: reduce)";

export const ease = {
  out: "power3.out",
  expo: "expo.out",
  inOut: "power2.inOut",
  back: "back.out(1.8)",
} as const;

export const duration = {
  fast: 0.35,
  base: 0.7,
  slow: 1.1,
} as const;

/**
 * Runs `build` inside a GSAP context scoped to `scope`, only when the reader
 * accepts motion. Everything created inside (tweens, ScrollTriggers,
 * SplitText instances) is reverted on unmount or when the media query flips.
 */
export function useEditorialMotion(
  scope: RefObject<HTMLElement | null>,
  build: (root: HTMLElement) => void | (() => void),
  dependencies: unknown[] = [],
) {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => build(root));
      return () => mm.revert();
    },
    { scope, dependencies },
  );
}

/** Makes elements hidden by the `[data-intro]` CSS rule visible again. */
export function showIntro(targets: gsap.TweenTarget) {
  gsap.set(targets, { visibility: "visible" });
}

/**
 * Word-by-word headline reveal. Each word slides up from behind a mask.
 * Re-splits on resize/font load via SplitText's autoSplit.
 */
export function revealWords(
  target: Element,
  vars: gsap.TweenVars = {},
): SplitText {
  showIntro(target);
  return SplitText.create(target, {
    type: "words",
    mask: "words",
    autoSplit: true,
    onSplit(self) {
      return gsap.from(self.words, {
        yPercent: 115,
        rotate: 3,
        duration: duration.slow,
        ease: ease.expo,
        stagger: 0.055,
        ...vars,
      });
    },
  });
}

/** Clip-path wipe used for editorial images and panels. */
export function clipReveal(
  target: gsap.TweenTarget,
  from: "bottom" | "top" | "left" | "right" = "bottom",
  vars: gsap.TweenVars = {},
) {
  const start = {
    bottom: "inset(100% 0% 0% 0%)",
    top: "inset(0% 0% 100% 0%)",
    left: "inset(0% 100% 0% 0%)",
    right: "inset(0% 0% 0% 100%)",
  }[from];
  showIntro(target);
  return gsap.fromTo(
    target,
    { clipPath: start },
    {
      clipPath: "inset(0% 0% 0% 0%)",
      duration: duration.slow,
      ease: ease.expo,
      ...vars,
    },
  );
}

/** Staggered rise for groups of items as they scroll into view. */
export function riseIn(
  targets: gsap.TweenTarget,
  trigger: Element,
  vars: gsap.TweenVars = {},
) {
  // fromTo with explicit end values so the element always settles at rest,
  // even if a previous run (e.g. a dev double-mount) left it mid-flight.
  return gsap.fromTo(targets, { y: 48, autoAlpha: 0 }, {
    y: 0,
    autoAlpha: 1,
    duration: duration.base,
    ease: ease.out,
    stagger: 0.09,
    scrollTrigger: { trigger, start: "top 82%", once: true },
    ...vars,
  });
}
