import Link from "next/link";
import { Logo } from "@/components/brand/logo";

const COLUMNS = [
  {
    title: "Read",
    links: [
      { href: "/#how", label: "How it works" },
      { href: "/#explore", label: "Explore categories" },
      { href: "/#today", label: "Today's front page" },
      { href: "/#about", label: "About WrapUp" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/signup", label: "Create your newspaper" },
      { href: "/login", label: "Log in" },
      { href: "/forgot-password", label: "Reset password" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink text-paper">
      <div className="wrap grid gap-12 pb-10 pt-16 md:grid-cols-12 md:pt-20">
        <div className="md:col-span-5">
          <Logo markTone="yellow" />
          <p className="mt-5 max-w-sm text-[0.95rem] leading-relaxed text-paper/70">
            A personalized daily newspaper. We summarise what publishers report
            and always link back to the original source.
          </p>
          <p lang="ur" dir="rtl" className="mt-4 w-fit text-lg text-yellow">
            آپ کی دنیا۔ آپ کی خبریں۔
          </p>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.title} className="md:col-span-3">
            <h2 className="kicker text-yellow">{col.title}</h2>
            <ul className="mt-5 space-y-3">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-[0.95rem] text-paper/80 underline-offset-4 transition-colors hover:text-paper hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="wrap border-t border-paper/15 py-6 text-xs text-paper/55">
        Headlines and summaries are attributed to their publishers. WrapUp does
        not republish full articles.
      </div>

      <div
        aria-hidden
        className="display pointer-events-none select-none whitespace-nowrap px-2 text-center text-[24vw] leading-[0.72] text-paper/[0.06]"
      >
        WrapUp
      </div>
    </footer>
  );
}
