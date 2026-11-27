/** Google sign-in only shows once it's configured in Supabase. */
export const isGoogleAuthEnabled =
  process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";
