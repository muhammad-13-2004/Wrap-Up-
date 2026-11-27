import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-cream">
      <div className="wrap flex h-[4.5rem] items-center">
        <Logo />
      </div>
      <div className="wrap flex flex-1 flex-col justify-center py-16">
        <p className="kicker text-coral-deep">Error 404</p>
        <h1 className="display mt-4 max-w-4xl text-[clamp(3rem,9vw,7.5rem)]">
          This page didn&apos;t make <em className="font-[440]">the edition.</em>
        </h1>
        <p className="mt-6 max-w-lg text-lg text-ink/75">
          The link may be old or mistyped. Head back to the front page and
          start from there.
        </p>
        <Link href="/" className={buttonStyles({ size: "lg", withBadge: true, className: "mt-10 self-start" })}>
          Back to the front page
          <ArrowBadge />
        </Link>
      </div>
    </main>
  );
}
