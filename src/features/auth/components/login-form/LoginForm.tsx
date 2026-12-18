"use client";

import { AuthLink } from "@/features/auth/components/AuthLink";
import { PasswordField } from "@/features/auth/components/login-form/PasswordField";
import { SubmitButton } from "@/features/auth/components/login-form/SubmitButton";
import { UsernameField } from "@/features/auth/components/login-form/UsernameField";
import { AUTH_COPY, AUTH_ROUTES } from "@/features/auth/constants";
import { useAuthForm } from "@/features/auth/hooks/useAuthForm";

export function LoginForm() {
  const { state, formAction, isPending } = useAuthForm("login");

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
      <SubmitButton isPending={isPending} />
      <div className="pt-1 text-center text-sm">
        <AuthLink href={AUTH_ROUTES.forgotPassword}>{AUTH_COPY.login.forgotPasswordLabel}</AuthLink>
      </div>
    </form>
  );
}
