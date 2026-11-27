"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { Field, FormAlert, TextInput } from "@/components/ui/field";
import { requestPasswordReset } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
  type ForgotPasswordValues,
} from "@/lib/validation/auth";
import { SubmitButton } from "./submit-button";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput, unknown, ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await requestPasswordReset(values);
    if (result.ok) setSentTo(values.email);
    else setError("root", { message: result.error });
  });

  if (sentTo) {
    return (
      <div className="space-y-6" role="status">
        <span className="grid size-16 place-items-center rounded-2xl bg-teal">
          <MailCheck className="size-8" />
        </span>
        <h2 className="display text-[2.6rem]">Check your inbox</h2>
        <p className="text-muted">
          If an account exists for <strong className="text-ink">{sentTo}</strong>, a
          link to set a new password is on its way. For your security it only works
          for a limited time.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/login" className={buttonStyles({ size: "md" })}>
            Back to log in
          </Link>
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className={cn(buttonStyles({ variant: "ghost", size: "md" }))}
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <h2 className="display text-[2.6rem]">Reset your password</h2>
        <p className="mt-2 text-muted">
          Enter the email you signed up with and we&apos;ll send you a secure link.
        </p>
      </div>

      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {errors.root?.message && (
          <FormAlert tone="error" title="We couldn't send the link">
            {errors.root.message}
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

        <SubmitButton pending={isSubmitting} pendingLabel="Sending link...">
          Send reset link
        </SubmitButton>
      </form>
    </div>
  );
}
