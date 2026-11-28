import { NextResponse, type NextRequest } from "next/server";
import { HOME_FOR_USER, isGuestOnlyPath, isProtectedPath } from "@/lib/auth/routes";
import { redirectWithCookies, updateSession } from "@/lib/supabase/proxy";

/**
 * Runs before every page request:
 *  1. refreshes the Supabase session cookie,
 *  2. sends signed-out visitors away from protected routes,
 *  3. sends signed-in users away from /login and /signup.
 * Onboarding status is checked by the pages themselves (needs a DB read).
 */
const STORY_PATH = /^\/story\/([^/]+)\/?$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function proxy(request: NextRequest) {
  // A malformed story id can never exist: answer with a real 404 straight
  // away (the page itself streams, so it could only send a "soft" 404).
  const story = STORY_PATH.exec(request.nextUrl.pathname);
  if (story && !UUID.test(story[1])) {
    return NextResponse.rewrite(new URL("/__missing-story", request.url), { status: 404 });
  }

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
    "/((?!_next/static|_next/image|icon.svg|favicon.ico|sw.js|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
