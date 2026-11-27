"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle } from "lucide-react";
import { Field, FormAlert, PasswordInput, TextInput } from "@/components/ui/field";
import { resendConfirmation, signUp } from "@/lib/auth/actions";
import { findLandingCategory, TONE_SURFACE } from "@/lib/content/categories";
import { cn } from "@/lib/utils";
import {
  PASSWORD_RULES,
  signupSchema,
  type SignupInput,
  type SignupValues,
} from "@/lib/validation/auth";
import { CheckEmail } from "./check-email";
import { GoogleButton } from "./google-button";
import { SubmitButton } from "./submit-button";

function PasswordChecklist({ value }: { value: string }) {
  return (
    <ul className="grid gap-1.5 sm:grid-cols-3" aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value);
        return (
          <li
            key={rule.id}
            className={cn("flex items-center gap-1.5 text-xs font-semibold transition-colors", met ? "text-success" : "text-muted")}
          >
            {met ? <Check className="size-3.5" strokeWidth={3} /> : <Circle className="size-3" />}
            {rule.label}
            <span className="sr-only">{met ? "(met)" : "(not met yet)"}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const startingCategory = findLandingCategory(searchParams.get("interest"));
  const interest = startingCategory?.slug ?? null;

  const [sentTo, setSentTo] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput, unknown, SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: "", email: "", password: "" },
  });
  const password = useWatch({ control, name: "password" }) ?? "";

  const onSubmit = handleSubmit(async (values) => {
    const result = await signUp(values, interest);
    if (!result.ok) {
      setError("root", { message: result.error });
      return;
    }
    if (result.needsConfirmation) {
      setSentTo(values.email);
      return;
    }
    // Email confirmation is off in Supabase: the user is already signed in.
    setRedirecting(true);
    router.replace(result.redirectTo ?? "/onboarding");
    router.refresh();
  });

  if (sentTo) {
    return (
      <CheckEmail
        email={sentTo}
        title="Check your inbox"
        onResend={() => resendConfirmation(sentTo, interest)}
        onBack={() => {
          setSentTo(null);
          reset({ fullName: "", email: "", password: "" });
        }}
      >
        <p>Click it to confirm your address and we&apos;ll take you straight to setting up your newspaper.</p>
      </CheckEmail>
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <h2 className="display text-[2.6rem]">Create your account</h2>
        <p className="mt-2 text-muted">Then we&apos;ll set up your newspaper together.</p>
        {startingCategory && (
          <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold">
            Starting with
            <span className={cn("rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[0.1em]", TONE_SURFACE[startingCategory.tone])}>
              {startingCategory.name}
            </span>
          </p>
        )}
      </div>

      <GoogleButton
        next={interest ? `/onboarding?interest=${interest}` : "/onboarding"}
        onError={(message) => setError("root", { message })}
      />

      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {errors.root?.message && (
          <FormAlert tone="error" title="We couldn't create your account">
            {errors.root.message}
          </FormAlert>
        )}

        <Field label="Your name" error={errors.fullName?.message}>
          {({ inputId, describedBy, invalid }) => (
            <TextInput
              id={inputId}
              autoComplete="name"
              placeholder="Ayesha Khan"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register("fullName")}
            />
          )}
        </Field>

        <Field label="Email" error={errors.email?.message}>
          {({ inputId, describedBy, invalid }) => (
            <TextInput
              id={inputId}
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register("email")}
            />
          )}
        </Field>

        <Field
          label="Password"
          error={errors.password?.message}
          hint={<PasswordChecklist value={password} />}
        >
          {({ inputId, describedBy, invalid }) => (
            <PasswordInput
              id={inputId}
              autoComplete="new-password"
              placeholder="Create a password"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register("password")}
            />
          )}
        </Field>

        <SubmitButton pending={isSubmitting || redirecting} pendingLabel="Creating your account...">
          Create my account
        </SubmitButton>

        <p className="text-center text-xs leading-relaxed text-muted">
          We&apos;ll email you a link to confirm your address before your first edition.
        </p>
      </form>
    </div>
  );
}
