import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { HOME_FOR_USER, ONBOARDING, safeNextPath } from "@/lib/auth/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Landing point for every Supabase email link and OAuth redirect.
 * Exchanges the one-time code (PKCE) or token hash for a session cookie, then
 * routes the user: reset-password links go to /reset-password, new users to
 * onboarding, everyone else to their newspaper.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const go = (path: string) => NextResponse.redirect(new URL(path, origin));
  const fail = (reason: string) => go(`/login?error=${reason}`);

  if (!getSupabaseEnv()) return fail("not_configured");

  const providerError = searchParams.get("error_code") ?? searchParams.get("error");
  if (providerError) return fail(providerError === "access_denied" ? "access_denied" : "link_invalid");

  const next = safeNextPath(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  const supabase = await createSupabaseServerClient();
  let userId: string | null = null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return fail("link_invalid");
    userId = data.user?.id ?? null;
  } else if (tokenHash && type && OTP_TYPES.includes(type as EmailOtpType)) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as EmailOtpType,
    });
    if (error) return fail("link_invalid");
    userId = data.user?.id ?? null;
    if (type === "recovery") return go("/reset-password");
  } else {
    return fail("link_invalid");
  }

  if (!userId) return fail("link_invalid");
  if (next === "/reset-password") return go(next);

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", userId)
    .maybeSingle();
  const completed = profile?.onboarding_completed ?? false;

  if (!completed) {
    return go(next?.startsWith(ONBOARDING) ? next : ONBOARDING);
  }
  return go(next && !next.startsWith(ONBOARDING) ? next : HOME_FOR_USER);
}
