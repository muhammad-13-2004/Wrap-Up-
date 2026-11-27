import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseEnv } from "./env";

/**
 * Cookie-less client for public reference data (e.g. the interests
 * catalogue). Carries no user session, so it's safe inside `"use cache"`.
 */
export function createSupabasePublicClient() {
  const { url, publishableKey } = requireSupabaseEnv();
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
