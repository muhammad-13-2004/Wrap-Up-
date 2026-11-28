import Link from "next/link";
import { Bookmark, Compass, LogOut, Newspaper, Search, SlidersHorizontal } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonStyles } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";
import type { CurrentUser } from "@/lib/auth/dal";
import { cn } from "@/lib/utils";

function initials(user: CurrentUser) {
  const source = user.fullName?.trim() || user.email || "?";
  const parts = source.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

const APP_LINKS = [
  { href: "/newspaper", label: "My newspaper", short: "Edition", Icon: Newspaper },
  { href: "/discover", label: "Discover", short: "Discover", Icon: Compass },
  { href: "/search", label: "Search", short: "Search", Icon: Search },
  { href: "/saved", label: "Saved", short: "Saved", Icon: Bookmark },
  { href: "/preferences", label: "Preferences", short: "Settings", Icon: SlidersHorizontal },
] as const;

export type AppRoute = (typeof APP_LINKS)[number]["href"];

/**
 * Header for signed-in pages: brand, app navigation, who's signed in, log out.
 * On phones the navigation moves to a bottom tab bar (`data-bottom-nav`;
 * globals.css adds room for it at the bottom of the page).
 */
export function AppHeader({ user, current }: { user: CurrentUser; current?: AppRoute }) {
  return (
    <>
      <header className="border-b border-ink/10 bg-paper">
        <div className="wrap flex h-[4.5rem] items-center justify-between gap-3">
          <Logo />
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            {user.onboardingCompleted && (
              <nav aria-label="App" className="hidden items-center gap-1 md:flex">
                {APP_LINKS.map(({ href, label, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={current === href ? "page" : undefined}
                    aria-label={label}
                    title={label}
                    className={cn(
                      buttonStyles({ variant: "ghost", size: "sm" }),
                      "gap-2 px-3",
                      current === href && "bg-yellow hover:bg-yellow-deep",
                    )}
                  >
                    <Icon className="size-4" />
                    <span className="hidden xl:inline">{label}</span>
                  </Link>
                ))}
              </nav>
            )}
            <span
              aria-hidden
              title={user.email ?? undefined}
              className="ml-1 hidden size-10 shrink-0 place-items-center rounded-full bg-yellow text-sm font-extrabold sm:grid"
            >
              {initials(user)}
            </span>
            <form action={signOut}>
              <button
                type="submit"
                aria-label="Log out"
                className={cn(buttonStyles({ variant: "ghost", size: "sm" }), "gap-2 px-3")}
              >
                <LogOut className="size-4" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {user.onboardingCompleted && (
        <nav
          aria-label="App"
          data-bottom-nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <ul className="mx-auto grid max-w-md grid-cols-5">
            {APP_LINKS.map(({ href, short, Icon }) => {
              const active = current === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className="flex flex-col items-center gap-1 px-1 py-2 text-[0.68rem] font-bold"
                  >
                    <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active ? "bg-yellow" : "text-ink/65")}>
                      <Icon className="size-[1.15rem]" />
                    </span>
                    <span className={active ? "text-ink" : "text-ink/60"}>{short}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}

/** Placeholder shown while the signed-in user loads. */
export function AppHeaderSkeleton() {
  return (
    <header className="border-b border-ink/10 bg-paper">
      <div className="wrap flex h-[4.5rem] items-center justify-between">
        <Logo />
        <span className="size-10 animate-pulse rounded-full bg-ink/10" />
      </div>
    </header>
  );
}

/** Header for signed-out visitors on public app pages (e.g. a shared story). */
export function GuestHeader({ next }: { next?: string }) {
  return (
    <header className="border-b border-ink/10 bg-paper">
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-3">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-2">
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className={buttonStyles({ variant: "ghost", size: "sm" })}>
            Log in
          </Link>
          <Link href="/signup" className={cn(buttonStyles({ variant: "primary", size: "sm" }), "px-4")}>
            <span className="sm:hidden">Sign up</span>
            <span className="hidden sm:inline">Create your newspaper</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
