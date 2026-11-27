"use client";

import { Fragment, useRef } from "react";
import { gsap } from "@/lib/animation/gsap";
import { useEditorialMotion } from "@/lib/animation/motion";

const WORDS: { text: string; urdu?: boolean }[] = [
  { text: "Technology" },
  { text: "Business" },
  { text: "سیاست", urdu: true },
  { text: "Politics" },
  { text: "Science" },
  { text: "Startups" },
  { text: "کھیل", urdu: true },
  { text: "Culture" },
  { text: "Sports" },
  { text: "World" },
  { text: "پاکستان", urdu: true },
];

function Row() {
  return (
    <div className="flex shrink-0 items-center">
      {WORDS.map((w, i) => (
        <Fragment key={i}>
          <span
            lang={w.urdu ? "ur" : undefined}
            className={
              w.urdu
                ? "px-6 text-[clamp(1.6rem,3.4vw,2.6rem)] leading-[1.6] text-paper"
                : "display px-6 text-[clamp(2rem,4.6vw,3.6rem)] italic leading-[1.4] text-yellow"
            }
          >
            {w.text}
          </span>
          <span aria-hidden className="size-3 shrink-0 rotate-45 bg-coral" />
        </Fragment>
      ))}
    </div>
  );
}

export function CategoryMarquee() {
  const ref = useRef<HTMLDivElement>(null);

  useEditorialMotion(ref, (root) => {
    const track = root.querySelector("[data-track]");
    const loop = gsap.to(track, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
    const slow = () => gsap.to(loop, { timeScale: 0.25, duration: 0.6 });
    const resume = () => gsap.to(loop, { timeScale: 1, duration: 0.6 });
    root.addEventListener("mouseenter", slow);
    root.addEventListener("mouseleave", resume);
    return () => {
      root.removeEventListener("mouseenter", slow);
      root.removeEventListener("mouseleave", resume);
    };
  });

  return (
    // overflow-x-clip trims the rotated band's corners without creating a scroll container.
    <div className="relative z-10 overflow-x-clip">
      <div
        ref={ref}
        className="-rotate-1 scale-[1.02] overflow-hidden bg-ink py-3"
        aria-label="Categories: Technology, Business, Politics, Science, Startups, Culture, Sports, World"
        role="img"
      >
        <div data-track className="flex w-max">
          <Row />
          <Row />
        </div>
      </div>
    </div>
  );
}
