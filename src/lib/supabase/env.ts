/**
 * Supabase connection settings. Both values are public by design (they ship
 * to the browser); data is protected by Row Level Security, not by hiding
 * these.
 */
export type SupabaseEnv = { url: string; publishableKey: string };

export const SUPABASE_NOT_CONFIGURED =
  "Supabase isn't configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local and restart the dev server.";

export function getSupabaseEnv(): SupabaseEnv | null {
  // Referenced literally so Next can inline them into client bundles.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function requireSupabaseEnv(): SupabaseEnv {
  const env = getSupabaseEnv();
  if (!env) throw new Error(SUPABASE_NOT_CONFIGURED);
  return env;
}
