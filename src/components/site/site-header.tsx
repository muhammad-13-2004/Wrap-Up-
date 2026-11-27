"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/animation/gsap";
import { MOTION_REDUCED } from "@/lib/animation/motion";
import { cn } from "@/lib/utils";

const NAV = [
  { id: "how", href: "/#how", label: "How it works" },
  { id: "explore", href: "/#explore", label: "Explore" },
  { id: "about", href: "/#about", label: "About" },
] as const;

const MENU_LINKS = [
  ...NAV,
  { id: "today", href: "/#today", label: "Today's front page" },
] as const;

type NavId = (typeof NAV)[number]["id"];

function prefersReducedMotion() {
  return window.matchMedia(MOTION_REDUCED).matches;
}

export function SiteHeader() {
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const menuTimeline = useRef<gsap.core.Timeline | null>(null);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<NavId | null>(null);
  const [hovered, setHovered] = useState<NavId | null>(null);

  // Track which landing section is in the middle of the viewport.
  useEffect(() => {
    const sections = NAV.map((n) => document.getElementById(n.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id as NavId;
          setActive((current) =>
            entry.isIntersecting ? id : current === id ? null : current,
          );
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  // Header gains a solid background once the page scrolls.
  useGSAP(
    () => {
      const header = headerRef.current;
      if (!header) return;
      ScrollTrigger.create({
        start: 60,
        end: "max",
        onToggle: (self) => header.toggleAttribute("data-scrolled", self.isActive),
      });
    },
    { scope: headerRef },
  );

  // Sliding highlight behind the hovered or active nav link.
  useGSAP(
    () => {
      const nav = navRef.current;
      const indicator = indicatorRef.current;
      if (!nav || !indicator) return;
      const target = hovered ?? active;
      const link = target
        ? nav.querySelector<HTMLElement>(`[data-nav="${target}"]`)
        : null;
      const d = prefersReducedMotion() ? 0 : 0.45;
      if (!link) {
        gsap.to(indicator, { autoAlpha: 0, scale: 0.85, duration: d * 0.6 });
        return;
      }
      gsap.to(indicator, {
        x: link.offsetLeft,
        width: link.offsetWidth,
        autoAlpha: 1,
        scale: 1,
        duration: d,
        ease: "power3.out",
      });
    },
    { dependencies: [hovered, active], scope: navRef },
  );

  // Mobile menu timeline, built once and played forwards/backwards.
  useGSAP(
    () => {
      const panel = panelRef.current;
      if (!panel) return;
      const reduce = prefersReducedMotion();
      const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
      tl.set(panel, { visibility: "visible" })
        .fromTo(
          panel,
          { clipPath: "inset(0% 0% 100% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: reduce ? 0 : 0.7 },
        )
        .from(
          panel.querySelectorAll("[data-menu-item]"),
          { yPercent: 70, autoAlpha: 0, stagger: 0.05, duration: reduce ? 0 : 0.6 },
          reduce ? 0 : "-=0.4",
        );
      menuTimeline.current = tl;
    },
    { scope: panelRef },
  );

  useEffect(() => {
    const tl = menuTimeline.current;
    if (tl) {
      if (open) tl.timeScale(1).play();
      else tl.timeScale(1.8).reverse();
    }
    document.documentElement.style.overflow = open ? "hidden" : "";
    if (!open) return;
    // The panel only becomes visible once the timeline renders its first
    // frame, so move focus on GSAP's next tick rather than synchronously.
    const focusClose = gsap.delayedCall(0.02, () => closeButtonRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      focusClose.kill();
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const closeMenu = () => setOpen(false);

  return (
    <>
      <header
        ref={headerRef}
        className="sticky top-0 z-50 transition-[background-color,box-shadow] duration-300 data-scrolled:bg-paper/92 data-scrolled:shadow-[0_1px_0_rgb(23_23_23/0.12)] data-scrolled:backdrop-blur-md"
      >
        <div className="wrap flex h-[4.5rem] items-center justify-between gap-6">
          <Logo />

          <nav aria-label="Main" className="hidden lg:block">
            <div
              ref={navRef}
              className="relative flex items-center"
              onMouseLeave={() => setHovered(null)}
            >
              <span
                ref={indicatorRef}
                aria-hidden
                className="invisible absolute left-0 top-0 h-full rounded-full bg-yellow opacity-0"
              />
              {NAV.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  data-nav={item.id}
                  aria-current={active === item.id ? "location" : undefined}
                  onMouseEnter={() => setHovered(item.id)}
                  onFocus={() => setHovered(item.id)}
                  onBlur={() => setHovered(null)}
                  className="relative z-10 rounded-full px-4 py-2 text-[0.92rem] font-semibold"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className={cn(buttonStyles({ variant: "ghost", size: "sm" }), "hidden sm:inline-flex")}
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className={cn(
                buttonStyles({ variant: "primary", size: "md", withBadge: true }),
                "hidden sm:inline-flex",
              )}
            >
              Create your newspaper
              <ArrowBadge />
            </Link>
            <button
              ref={menuButtonRef}
              type="button"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen(true)}
              className="grid size-11 place-items-center rounded-full bg-yellow text-ink transition-colors hover:bg-yellow-deep lg:hidden"
            >
              <Menu className="size-5" strokeWidth={2.4} />
            </button>
          </div>
        </div>
      </header>

      <div
        ref={panelRef}
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!open}
        className="invisible fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-ink text-paper lg:hidden"
        style={{ clipPath: "inset(0% 0% 100% 0%)" }}
      >
        <div className="wrap flex h-[4.5rem] shrink-0 items-center justify-between">
          <Logo markTone="yellow" />
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close menu"
            onClick={() => {
              closeMenu();
              menuButtonRef.current?.focus();
            }}
            className="grid size-11 place-items-center rounded-full bg-paper text-ink"
          >
            <X className="size-5" strokeWidth={2.4} />
          </button>
        </div>

        <nav aria-label="Mobile" className="wrap flex flex-1 flex-col justify-center gap-1 py-10">
          {MENU_LINKS.map((item, i) => (
            <div key={item.id} className="overflow-hidden">
              <Link
                href={item.href}
                data-menu-item
                onClick={closeMenu}
                className="group flex items-baseline gap-4 py-2"
              >
                <span className="kicker tabular-nums text-yellow">0{i + 1}</span>
                <span className="display text-[clamp(2.6rem,11vw,4.5rem)] transition-colors group-hover:text-yellow">
                  {item.label}
                </span>
              </Link>
            </div>
          ))}
        </nav>

        <div className="wrap flex shrink-0 flex-col gap-3 pb-8 sm:flex-row" data-menu-item>
          <Link
            href="/signup"
            onClick={closeMenu}
            className={buttonStyles({ variant: "yellow", size: "lg", withBadge: true })}
          >
            Create your newspaper
            <ArrowBadge tone="ink" />
          </Link>
          <Link
            href="/login"
            onClick={closeMenu}
            className={cn(
              buttonStyles({ variant: "outline", size: "lg" }),
              "text-paper shadow-[inset_0_0_0_2px_var(--color-paper)] hover:bg-paper hover:text-ink",
            )}
          >
            Log in
          </Link>
        </div>
      </div>
    </>
  );
}
