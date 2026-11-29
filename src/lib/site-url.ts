/**
 * The public address of this deployment, used in email links (sign-up
 * confirmation, password reset) and OAuth redirects.
 *
 * Order:
 *  1. SITE_URL: set it per environment (.env.local → http://localhost:3000,
 *     Vercel Production → https://your-app.vercel.app). Read at runtime, so
 *     changing it needs a redeploy but not a code change.
 *  2. NEXT_PUBLIC_SITE_URL: older name, still honoured.
 *  3. On Vercel, its own system variables: the production domain in
 *     Production, the branch / deployment URL in Preview.
 *  4. The request's own origin.
 *  5. http://localhost:3000.
 *
 * A localhost value is ignored on a Vercel deployment, so a copied dev
 * setting can never put localhost links in real emails.
 */

type Env = Record<string, string | undefined>;
type RequestOrigin = { origin?: string | null; host?: string | null; proto?: string | null };

const clean = (v: string | undefined) => v?.trim().replace(/^"|"$/g, "") || undefined;

function normalise(value: string | undefined): string | null {
  const raw = clean(value);
  if (!raw) return null;
  try {
    const url = new URL(raw.includes("://") ? raw : `https://${raw}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

const isLocal = (origin: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

export function resolveSiteUrl(env: Env, request: RequestOrigin = {}): string {
  const onVercel = Boolean(clean(env.VERCEL_ENV));
  const accept = (origin: string | null) => (origin && !(onVercel && isLocal(origin)) ? origin : null);

  const explicit = accept(normalise(env.SITE_URL)) ?? accept(normalise(env.NEXT_PUBLIC_SITE_URL));
  if (explicit) return explicit;

  if (onVercel) {
    const vercel =
      clean(env.VERCEL_ENV) === "production"
        ? normalise(env.VERCEL_PROJECT_PRODUCTION_URL) ?? normalise(env.VERCEL_URL)
        : normalise(env.VERCEL_BRANCH_URL) ?? normalise(env.VERCEL_URL);
    if (vercel) return vercel;
  }

  const fromOrigin = normalise(request.origin ?? undefined);
  if (fromOrigin) return fromOrigin;
  const host = clean(request.host ?? undefined);
  if (host) {
    const proto = clean(request.proto ?? undefined) ?? (/^(localhost|127\.0\.0\.1)/.test(host) ? "http" : "https");
    const fromHost = normalise(`${proto}://${host}`);
    if (fromHost) return fromHost;
  }
  return "https://wrapup-cye.vercel.app/";
}
