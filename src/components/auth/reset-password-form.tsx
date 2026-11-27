"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle } from "lucide-react";
import { Field, FormAlert, PasswordInput } from "@/components/ui/field";
import { updatePassword } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import {
  PASSWORD_RULES,
  resetPasswordSchema,
  type ResetPasswordInput,
  type ResetPasswordValues,
} from "@/lib/validation/auth";
import { SubmitButton } from "./submit-button";

export function ResetPasswordForm({ email }: { email: string | null }) {
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput, unknown, ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const password = useWatch({ control, name: "password" }) ?? "";

  const onSubmit = handleSubmit(async (values) => {
    const result = await updatePassword(values);
    if (!result.ok) {
      setError("root", { message: result.error });
      return;
    }
    setRedirecting(true);
    router.replace(result.redirectTo ?? "/newspaper");
    router.refresh();
  });

  return (
    <div className="space-y-7">
      <div>
        <h2 className="display text-[2.4rem] sm:text-[2.6rem]">Choose a new password</h2>
        {email && (
          <p className="mt-2 text-muted">
            For <strong className="break-all text-ink">{email}</strong>
          </p>
        )}
      </div>

      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {errors.root?.message && (
          <FormAlert tone="error" title="We couldn't update your password">
            {errors.root.message}
          </FormAlert>
        )}

        <Field
          label="New password"
          error={errors.password?.message}
          hint={
            <ul className="grid gap-1.5 sm:grid-cols-3" aria-label="Password requirements">
              {PASSWORD_RULES.map((rule) => {
                const met = rule.test(password);
                return (
                  <li
                    key={rule.id}
                    className={cn("flex items-center gap-1.5 text-xs font-semibold", met ? "text-success" : "text-muted")}
                  >
                    {met ? <Check className="size-3.5" strokeWidth={3} /> : <Circle className="size-3" />}
                    {rule.label}
                  </li>
                );
              })}
            </ul>
          }
        >
          {({ inputId, describedBy, invalid }) => (
            <PasswordInput
              id={inputId}
              autoComplete="new-password"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register("password")}
            />
          )}
        </Field>

        <Field label="Confirm new password" error={errors.confirmPassword?.message}>
          {({ inputId, describedBy, invalid }) => (
            <PasswordInput
              id={inputId}
              autoComplete="new-password"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              {...register("confirmPassword")}
            />
          )}
        </Field>

        <SubmitButton pending={isSubmitting || redirecting} pendingLabel="Saving...">
          Save new password
        </SubmitButton>
      </form>
    </div>
  );
}
