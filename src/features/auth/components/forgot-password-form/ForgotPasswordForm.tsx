"use client";

import { RecoveryCodeField } from "@/features/auth/components/forgot-password-form/RecoveryCodeField";
import { SubmitButton } from "@/features/auth/components/forgot-password-form/SubmitButton";
import { ConfirmPasswordField } from "@/features/auth/components/register-form/ConfirmPasswordField";
import { PasswordField } from "@/features/auth/components/register-form/PasswordField";
import { UsernameField } from "@/features/auth/components/register-form/UsernameField";
import { AUTH_COPY } from "@/features/auth/constants";
import { useAuthForm } from "@/features/auth/hooks/useAuthForm";

export function ForgotPasswordForm() {
  const { state, formAction, isPending } = useAuthForm("recover");

  return (
    <form action={formAction} noValidate aria-busy={isPending} className="space-y-4">
      <UsernameField
        defaultValue={state.values.username}
        disabled={isPending}
        error={state.fieldErrors.username}
      />
      <RecoveryCodeField
        defaultValue={state.values.recoveryCode}
        disabled={isPending}
        error={state.fieldErrors.recoveryCode}
      />
      <PasswordField
        label={AUTH_COPY.fields.newPasswordLabel}
        defaultValue={state.values.password}
        disabled={isPending}
        error={state.fieldErrors.password}
      />
      <ConfirmPasswordField
        label={AUTH_COPY.fields.confirmNewPasswordLabel}
        defaultValue={state.values.confirmPassword}
        disabled={isPending}
        error={state.fieldErrors.confirmPassword}
      />
      <SubmitButton isPending={isPending} />
    </form>
  );
}
