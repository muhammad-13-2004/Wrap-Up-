import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginArt } from "@/components/auth/auth-art";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthShell
      tone="purple"
      kicker="Welcome back"
      title={
        <>
          Your edition is <em className="font-[440]">waiting.</em>
        </>
      }
      body="Sign in to read today's paper, your saved stories and the topics you follow."
      art={<LoginArt />}
      topLink={{ prompt: "New to WrapUp?", href: "/signup", label: "Create your newspaper" }}
    >
      {/* LoginForm reads ?next= and ?error= with useSearchParams. */}
      <Suspense fallback={<div className="h-[26rem]" aria-hidden />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
