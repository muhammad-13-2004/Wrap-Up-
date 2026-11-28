/** Routes that require a signed-in user. */
export const PROTECTED_PREFIXES = [
  "/onboarding",
  "/newspaper",
  "/preferences",
  "/saved",
  "/discover",
  "/search",
  "/reset-password",
] as const;

/** Routes a signed-in user doesn't need (they're sent to their newspaper). */
export const GUEST_ONLY_ROUTES = ["/login", "/signup"] as const;

export const HOME_FOR_USER = "/newspaper";
export const ONBOARDING = "/onboarding";

function matches(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isProtectedPath(pathname: string) {
  return PROTECTED_PREFIXES.some((r) => matches(pathname, r));
}

export function isGuestOnlyPath(pathname: string) {
  return GUEST_ONLY_ROUTES.some((r) => matches(pathname, r));
}

/**
 * Accepts only same-site relative paths for post-login redirects, so a
 * crafted `?next=https://evil.example` can't bounce users off-site.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (isGuestOnlyPath(next.split("?")[0])) return null;
  return next;
}

/** Where to send a user after they sign in. */
export function landingPathFor(onboardingCompleted: boolean, next?: string | null) {
  if (!onboardingCompleted) return ONBOARDING;
  return safeNextPath(next) ?? HOME_FOR_USER;
}
