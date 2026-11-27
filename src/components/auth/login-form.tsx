"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field, FormAlert, PasswordInput, TextInput } from "@/components/ui/field";
import { resendConfirmation, signIn } from "@/lib/auth/actions";
import { CALLBACK_ERRORS } from "@/lib/auth/errors";
import { loginSchema, type LoginInput, type LoginValues } from "@/lib/validation/auth";
import { CheckEmail } from "./check-email";
import { GoogleButton } from "./google-button";
import { SubmitButton } from "./submit-button";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const callbackError = CALLBACK_ERRORS[searchParams.get("error") ?? ""];

  const [redirecting, setRedirecting] = useState(false);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resentTo, setResentTo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput, unknown, LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setUnconfirmedEmail(null);
    const result = await signIn(values, next);
    if (!result.ok) {
      if (result.code === "email_not_confirmed") setUnconfirmedEmail(values.email);
      setError("root", { message: result.error });
      return;
    }
    setRedirecting(true);
    router.replace(result.redirectTo ?? "/newspaper");
    router.refresh();
  });

  if (resentTo) {
    return (
      <CheckEmail
        email={resentTo}
        title="Confirm your email"
        onResend={() => resendConfirmation(resentTo)}
        onBack={() => setResentTo(null)}
        backLabel="Back to log in"
      >
        <p>Click it to confirm your address, then log in.</p>
      </CheckEmail>
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <h2 className="display text-[2.6rem]">Log in</h2>
        <p className="mt-2 text-muted">Pick up today&apos;s edition where you left it.</p>
      </div>

      {callbackError && !errors.root && (
        <FormAlert tone="error" title="That didn't work">
          {callbackError}
        </FormAlert>
      )}

      <GoogleButton next={next} onError={(message) => setError("root", { message })} />

      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {errors.root?.message && (
          <FormAlert tone="error" title="We couldn't sign you in">
            <p>{errors.root.message}</p>
            {unconfirmedEmail && (
              <button
                type="button"
                className="mt-2 font-bold underline decoration-coral decoration-2 underline-offset-4"
                onClick={async () => {
                  const result = await resendConfirmation(unconfirmedEmail);
                  if (result.ok) setResentTo(unconfirmedEmail);
                  else setError("root", { message: result.error });
                }}
              >
                Send the confirmation link again
              </button>
            )}
          </FormAlert>
        )}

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
          action={
            <Link
              href="/forgot-password"
              className="text-sm font-bold text-ink/70 underline-offset-4 hover:text-ink hover:underline"
            >
              Forgot password?
            </Link>
          }
        >
          {({ inputId, describedBy, invalid }) => (
            <PasswordInput
              id={inputId}
              autoComplete="current-password"
              placeholder="Your password"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register("password")}
            />
          )}
        </Field>

        <SubmitButton
          pending={isSubmitting || redirecting}
          pendingLabel={redirecting ? "Opening your edition..." : "Signing you in..."}
        >
          Log in
        </SubmitButton>
      </form>
    </div>
  );
}
