"use client";

import { AuthShell } from "@/features/auth/components/AuthShell";
import { SignedInState } from "@/features/auth/components/SignedInState";
import { RecoveryCodePanel } from "@/features/auth/components/recovery-code/RecoveryCodePanel";
import { RegisterForm } from "@/features/auth/components/register-form/RegisterForm";
import { AUTH_COPY } from "@/features/auth/constants";
import { useAuthForm } from "@/features/auth/hooks/useAuthForm";
import { useSession } from "@/shared/hooks/use-session";

// RegisterContainer owns the form and the one-time recovery-code step after registration.
export function RegisterContainer() {
  const { status, user } = useSession();
  const { state, formAction, isPending, recoveryCode } = useAuthForm("register");

  return (
    <AuthShell
      title={AUTH_COPY.register.title}
      subtitle={AUTH_COPY.register.subtitle}
      footerLink={AUTH_COPY.register.footer}
    >
      {recoveryCode ? (
        <RecoveryCodePanel code={recoveryCode} />
      ) : status === "authenticated" && user ? (
        <SignedInState username={user.username} />
      ) : (
        <RegisterForm state={state} formAction={formAction} isPending={isPending} />
      )}
    </AuthShell>
  );
}
