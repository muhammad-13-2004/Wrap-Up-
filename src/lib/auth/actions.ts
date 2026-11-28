"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv, SUPABASE_NOT_CONFIGURED } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  emailField,
  forgotPasswordSchema,
  interestSlug,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/validation/auth";
import { clientIp, LIMITS, limitKey, rateLimit, type LimitRule } from "@/lib/http/rate-limit";
import { describeAuthError } from "./errors";
import { landingPathFor, ONBOARDING, safeNextPath } from "./routes";

/**
 * Auth server actions. Every input is re-validated here: the client-side
 * checks are for convenience, these are the ones that count.
 */

export type AuthResult =
  | { ok: true; redirectTo?: string; needsConfirmation?: boolean; url?: string }
  | { ok: false; error: string; code?: string };

const INVALID_INPUT: AuthResult = { ok: false, error: "Please check the form and try again." };

async function siteOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function callbackUrl(origin: string, next: string) {
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

/** Per-IP (and per-email when given) attempt limit. Returns an error result when over it. */
async function tooMany(rule: LimitRule, email?: string): Promise<AuthResult | null> {
  const ip = await clientIp();
  const checks = [rateLimit(rule, limitKey(rule, ip, email))];
  // A looser per-IP cap stops one address cycling through many emails.
  if (email) checks.push(rateLimit({ ...rule, name: `${rule.name}-ip`, limit: rule.limit * 3 }, limitKey({ name: `${rule.name}-ip` }, ip)));
  for (const result of await Promise.all(checks)) {
    if (!result.ok) return { ok: false, error: result.message, code: "rate_limited" };
  }
  return null;
}

async function onboardingCompleted(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", userId)
    .maybeSingle();
  return data?.onboarding_completed ?? false;
}

function onboardingPath(interest?: string | null) {
  const parsed = interestSlug.safeParse(interest);
  return parsed.success ? `${ONBOARDING}?interest=${parsed.data}` : ONBOARDING;
}

export async function signIn(input: unknown, next?: string | null): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { ok: false, error: SUPABASE_NOT_CONFIGURED };
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return INVALID_INPUT;
  const limited = await tooMany(LIMITS.signIn, parsed.data.email);
  if (limited) return limited;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: describeAuthError(error), code: error.code };

  const completed = await onboardingCompleted(supabase, data.user.id);
  return { ok: true, redirectTo: landingPathFor(completed, next) };
}

export async function signUp(input: unknown, interest?: string | null): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { ok: false, error: SUPABASE_NOT_CONFIGURED };
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return INVALID_INPUT;

  const { fullName, email, password } = parsed.data;
  const limited = await tooMany(LIMITS.signUp);
  if (limited) return limited;
  const destination = onboardingPath(interest);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackUrl(await siteOrigin(), destination),
      data: { full_name: fullName },
    },
  });
  if (error) return { ok: false, error: describeAuthError(error), code: error.code };

  // Email confirmation on (the default): no session until the link is clicked.
  // Supabase deliberately returns the same response for an existing email, so
  // we don't reveal whether an account exists.
  if (!data.session) return { ok: true, needsConfirmation: true };
  return { ok: true, redirectTo: destination };
}

export async function resendConfirmation(email: unknown, interest?: string | null): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { ok: false, error: SUPABASE_NOT_CONFIGURED };
  const parsed = emailField.safeParse(email);
  if (!parsed.success) return INVALID_INPUT;
  const limited = await tooMany(LIMITS.emailLink, parsed.data);
  if (limited) return limited;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data,
    options: { emailRedirectTo: callbackUrl(await siteOrigin(), onboardingPath(interest)) },
  });
  if (error) return { ok: false, error: describeAuthError(error), code: error.code };
  return { ok: true };
}

export async function requestPasswordReset(input: unknown): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { ok: false, error: SUPABASE_NOT_CONFIGURED };
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return INVALID_INPUT;
  const limited = await tooMany(LIMITS.emailLink, parsed.data.email);
  if (limited) return limited;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callbackUrl(await siteOrigin(), "/reset-password"),
  });
  // Only surface errors that don't reveal whether the account exists.
  if (error && (error.code?.startsWith("over_") || (error.status ?? 0) >= 500)) {
    return { ok: false, error: describeAuthError(error), code: error.code };
  }
  return { ok: true };
}

export async function updatePassword(input: unknown): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { ok: false, error: SUPABASE_NOT_CONFIGURED };
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return INVALID_INPUT;
  const limited = await tooMany(LIMITS.passwordUpdate);
  if (limited) return limited;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: describeAuthError(error), code: error.code };

  const completed = await onboardingCompleted(supabase, data.user.id);
  return { ok: true, redirectTo: landingPathFor(completed) };
}

export async function signInWithGoogle(next?: string | null): Promise<AuthResult> {
  if (!getSupabaseEnv()) return { ok: false, error: SUPABASE_NOT_CONFIGURED };
  const supabase = await createSupabaseServerClient();
  const safeNext = safeNextPath(next);
  const redirectTo = `${await siteOrigin()}/auth/callback${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ""}`;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
  if (error || !data.url) {
    return { ok: false, error: error ? describeAuthError(error) : "Google sign-in isn't available right now." };
  }
  return { ok: true, url: data.url };
}

export async function signOut() {
  if (getSupabaseEnv()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
