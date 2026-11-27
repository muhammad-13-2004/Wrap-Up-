import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupArt } from "@/components/auth/auth-art";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = { title: "Create your newspaper" };

export default function SignupPage() {
  return (
    <AuthShell
      tone="coral"
      kicker="Create your newspaper"
      title={
        <>
          Build a paper around <em className="font-[440]">you.</em>
        </>
      }
      body="Create an account, tell us what you care about, and we'll set your first edition."
      art={<SignupArt />}
      topLink={{ prompt: "Already reading?", href: "/login", label: "Log in" }}
    >
      {/* SignupForm reads ?interest= with useSearchParams, which needs a Suspense boundary. */}
      <Suspense fallback={<div className="h-[34rem]" aria-hidden />}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}
