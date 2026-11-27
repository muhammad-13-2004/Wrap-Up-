import type { AuthError } from "@supabase/supabase-js";

/** Turns Supabase auth errors into plain-language messages for readers. */
export function describeAuthError(error: Pick<AuthError, "code" | "message" | "status">): string {
  switch (error.code) {
    case "invalid_credentials":
      return "That email and password don't match. Check them and try again.";
    case "email_not_confirmed":
      return "Please confirm your email first. We can send the link again.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try logging in instead.";
    case "weak_password":
      return "That password is too easy to guess. Try a longer one with letters and numbers.";
    case "same_password":
      return "Your new password must be different from your current one.";
    case "email_address_invalid":
      return "That email address can't be used. Check it for typos.";
    case "over_email_send_rate_limit":
      return "We've sent too many emails in a short time. Wait a few minutes and try again.";
    case "over_request_rate_limit":
      return "Too many attempts. Wait a minute and try again.";
    case "signup_disabled":
      return "New sign-ups are turned off right now.";
    case "otp_expired":
    case "flow_state_expired":
    case "flow_state_not_found":
    case "bad_code_verifier":
      return "That link has expired or was already used. Request a new one.";
    case "session_not_found":
    case "session_expired":
      return "Your session has ended. Log in again to continue.";
    case "provider_disabled":
      return "That sign-in method isn't turned on yet.";
    default:
      if (error.status && error.status >= 500) {
        return "Our sign-in service is having trouble. Please try again in a moment.";
      }
      return error.message || "Something went wrong. Please try again.";
  }
}

/** Messages for `?error=` codes the callback route sends to /login. */
export const CALLBACK_ERRORS: Record<string, string> = {
  link_invalid:
    "That link has expired, was already used, or was opened in a different browser. Log in, or request a new link.",
  access_denied: "Sign-in was cancelled.",
  not_configured: "Sign-in isn't configured on this server yet.",
};
