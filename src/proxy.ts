import type { NextRequest } from "next/server";
import { HOME_FOR_USER, isGuestOnlyPath, isProtectedPath } from "@/lib/auth/routes";
import { redirectWithCookies, updateSession } from "@/lib/supabase/proxy";

/**
 * Runs before every page request:
 *  1. refreshes the Supabase session cookie,
 *  2. sends signed-out visitors away from protected routes,
 *  3. sends signed-in users away from /login and /signup.
 * Onboarding status is checked by the pages themselves (needs a DB read).
 */
export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (!userId && isProtectedPath(pathname)) {
    const next = encodeURIComponent(`${pathname}${search}`);
    return redirectWithCookies(request, response, "/login", `?next=${next}`);
  }

  if (userId && isGuestOnlyPath(pathname)) {
    return redirectWithCookies(request, response, HOME_FOR_USER);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and image files.
    "/((?!_next/static|_next/image|icon.svg|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
