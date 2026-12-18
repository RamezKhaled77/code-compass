"use client";

import { ConfirmPasswordField } from "@/features/auth/components/register-form/ConfirmPasswordField";
import { PasswordField } from "@/features/auth/components/register-form/PasswordField";
import { SubmitButton } from "@/features/auth/components/register-form/SubmitButton";
import { UsernameField } from "@/features/auth/components/register-form/UsernameField";
import type { AuthFormState } from "@/features/auth/types";

type RegisterFormProps = {
  state: AuthFormState;
  formAction: (formData: FormData) => void;
  isPending: boolean;
};

export function RegisterForm({ state, formAction, isPending }: RegisterFormProps) {
  return (
    <form action={formAction} noValidate aria-busy={isPending} className="space-y-4">
      <UsernameField
        defaultValue={state.values.username}
        disabled={isPending}
        error={state.fieldErrors.username}
      />
      <PasswordField
        defaultValue={state.values.password}
        disabled={isPending}
        error={state.fieldErrors.password}
      />
      <ConfirmPasswordField
        defaultValue={state.values.confirmPassword}
        disabled={isPending}
        error={state.fieldErrors.confirmPassword}
      />
      <SubmitButton isPending={isPending} />
    </form>
  );
}
