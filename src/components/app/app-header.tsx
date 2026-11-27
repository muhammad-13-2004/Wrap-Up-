import { LogOut } from "lucide-react";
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

/** Header for signed-in pages: brand, who's signed in, and log out. */
export function AppHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="border-b border-ink/10 bg-paper">
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-4">
        <Logo />
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-full bg-yellow text-sm font-extrabold"
            >
              {initials(user)}
            </span>
            <span className="hidden min-w-0 flex-col leading-tight sm:flex">
              <span className="truncate text-sm font-bold">{user.fullName ?? "Reader"}</span>
              <span className="truncate text-xs text-muted">{user.email}</span>
            </span>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              className={cn(buttonStyles({ variant: "ghost", size: "sm" }), "gap-2 px-3")}
            >
              <LogOut className="size-4" />
              <span>Log out</span>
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
