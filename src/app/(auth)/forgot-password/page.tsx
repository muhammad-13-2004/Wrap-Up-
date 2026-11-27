import type { Metadata } from "next";
import { ResetArt } from "@/components/auth/auth-art";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      tone="teal"
      kicker="Password reset"
      title={
        <>
          It happens to the best <em className="font-[440]">editors.</em>
        </>
      }
      body="We'll email you a secure link so you can set a new password and get back to your edition."
      art={<ResetArt />}
      topLink={{ prompt: "Remembered it?", href: "/login", label: "Log in" }}
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
