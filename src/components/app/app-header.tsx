import Link from "next/link";
import { LogOut, Newspaper, SlidersHorizontal } from "lucide-react";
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
  { href: "/newspaper", label: "My newspaper", Icon: Newspaper },
  { href: "/preferences", label: "Preferences", Icon: SlidersHorizontal },
] as const;

/** Header for signed-in pages: brand, app navigation, who's signed in, log out. */
export function AppHeader({
  user,
  current,
}: {
  user: CurrentUser;
  current?: (typeof APP_LINKS)[number]["href"];
}) {
  return (
    <header className="border-b border-ink/10 bg-paper">
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-3">
        <Logo />
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          {user.onboardingCompleted && (
            <nav aria-label="App" className="flex items-center gap-1">
              {APP_LINKS.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={current === href ? "page" : undefined}
                  aria-label={label}
                  className={cn(
                    buttonStyles({ variant: "ghost", size: "sm" }),
                    "gap-2 px-3",
                    current === href && "bg-yellow hover:bg-yellow-deep",
                  )}
                >
                  <Icon className="size-4" />
                  <span className="hidden md:inline">{label}</span>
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
