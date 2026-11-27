import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetArt } from "@/components/auth/auth-art";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Choose a new password" };

/** Reached from the reset email via /auth/callback, which signs the user in. */
export default function ResetPasswordPage() {
  return (
    <AuthShell
      tone="teal"
      kicker="Password reset"
      title={
        <>
          Fresh start, <em className="font-[440]">same paper.</em>
        </>
      }
      body="Pick a new password. You'll go straight back to your edition afterwards."
      art={<ResetArt />}
    >
      <Suspense fallback={<div className="h-[24rem]" aria-hidden />}>
        <ResetPasswordGate />
      </Suspense>
    </AuthShell>
  );
}

async function ResetPasswordGate() {
  const user = await requireUser("/reset-password");
  return <ResetPasswordForm email={user.email} />;
}
