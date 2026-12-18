"use client";

import { AuthShell } from "@/features/auth/components/AuthShell";
import { SignedInState } from "@/features/auth/components/SignedInState";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form/ForgotPasswordForm";
import { AUTH_COPY } from "@/features/auth/constants";
import { useSession } from "@/shared/hooks/use-session";

// ForgotPasswordContainer selects the session state and composes the recovery form shell.
export function ForgotPasswordContainer() {
  const { status, user } = useSession();

  return (
    <AuthShell
      title={AUTH_COPY.recover.title}
      subtitle={AUTH_COPY.recover.subtitle}
      footerLink={AUTH_COPY.recover.footer}
    >
      {status === "authenticated" && user ? (
        <SignedInState username={user.username} />
      ) : (
        <ForgotPasswordForm />
      )}
    </AuthShell>
  );
}
