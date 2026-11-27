import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

export const SECRET_KEY_MISSING =
  "SUPABASE_SECRET_KEY isn't set. Add the secret key (sb_secret_...) from Supabase -> Project Settings -> API Keys to .env.local and restart the dev server.";

/**
 * Privileged client using the secret key. Bypasses RLS, so it's only for
 * trusted server jobs (news ingestion). Never import from client code and
 * never use it to read or write a user's own data.
 */
export function createSupabaseAdminClient() {
  const env = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim().replace(/^"|"$/g, "");
  if (!env || !secretKey) return null;
  return createClient(env.url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
