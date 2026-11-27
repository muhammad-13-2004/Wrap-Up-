"use client";

import { useId, useRef } from "react";
import { gsap } from "@/lib/animation/gsap";
import { useEditorialMotion } from "@/lib/animation/motion";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";

/** Circular "press stamp" with the tagline running around the edge. */
export function Stamp({
  className,
  text = "Your world · Your news · Your WrapUp · ",
  ring = "var(--color-ink)",
  label = "var(--color-paper)",
}: {
  className?: string;
  text?: string;
  ring?: string;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, "");

  useEditorialMotion(ref, (root) => {
    gsap.to(root.querySelector("[data-ring]"), {
      rotate: 360,
      duration: 24,
      ease: "none",
      repeat: -1,
      transformOrigin: "50% 50%",
    });
  });

  return (
    <div ref={ref} aria-hidden className={cn("relative size-32", className)}>
      <svg viewBox="0 0 120 120" className="size-full" data-ring>
        <circle cx="60" cy="60" r="59" fill={ring} />
        <defs>
          <path
            id={`stamp-${id}`}
            d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0"
          />
        </defs>
        <text
          fill={label}
          fontSize="10.5"
          fontWeight="800"
          letterSpacing="2.4"
          style={{ textTransform: "uppercase", fontFamily: "var(--font-sans)" }}
        >
          <textPath href={`#stamp-${id}`}>{text}</textPath>
        </text>
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <LogoMark tone="yellow" className="size-10" />
      </div>
    </div>
  );
}
