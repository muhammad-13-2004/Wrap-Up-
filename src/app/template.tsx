"use client";

import { useRef } from "react";
import { gsap } from "@/lib/animation/gsap";
import { useEditorialMotion } from "@/lib/animation/motion";

/** Short fade-and-rise between routes. Skipped when reduced motion is preferred. */
export default function Template({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEditorialMotion(ref, (root) => {
    gsap.from(root, {
      autoAlpha: 0,
      y: 14,
      duration: 0.45,
      ease: "power2.out",
      clearProps: "transform,opacity,visibility",
    });
  });

  return <div ref={ref}>{children}</div>;
}
