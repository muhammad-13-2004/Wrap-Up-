import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { HOME_FOR_USER, ONBOARDING } from "./routes";

/** The narrow user shape pages are allowed to see. */
export type CurrentUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  firstName: string | null;
  onboardingCompleted: boolean;
};

export const PROFILES_MISSING =
  "The profiles table doesn't exist yet. Run supabase/migrations/20261127000001_profiles.sql in the Supabase SQL Editor.";

export class SetupError extends Error {}

/**
 * Reads the signed-in user (verified with the Auth server) and their profile.
 * Returns null when nobody is signed in. Request-time only: call it from
 * inside a <Suspense> boundary.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Supabase checks token expiry with Date.now(). Mark this as request-time
  // work so Next never tries to run it while prerendering the page shell.
  await connection();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    // PGRST205 / 42P01: table not found. Anything else is a real failure.
    if (error.code === "PGRST205" || error.code === "42P01") throw new SetupError(PROFILES_MISSING);
    throw new Error(`Couldn't load your profile: ${error.message}`);
  }

  const fullName =
    profile?.full_name ?? (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null);

  return {
    id: user.id,
    email: user.email ?? null,
    fullName,
    firstName: fullName?.trim().split(/\s+/)[0] ?? null,
    onboardingCompleted: profile?.onboarding_completed ?? false,
  };
}

/** Like getCurrentUser, but sends signed-out visitors to /login. */
export async function requireUser(nextPath?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  return user;
}

/** For app pages: requires a user who has finished onboarding. */
export async function requireOnboardedUser(nextPath?: string): Promise<CurrentUser> {
  const user = await requireUser(nextPath);
  if (!user.onboardingCompleted) redirect(ONBOARDING);
  return user;
}

/** For /onboarding: requires a user who hasn't finished it yet. */
export async function requireUserNeedingOnboarding(): Promise<CurrentUser> {
  const user = await requireUser(ONBOARDING);
  if (user.onboardingCompleted) redirect(HOME_FOR_USER);
  return user;
}
