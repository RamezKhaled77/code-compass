"use client";

import { AuthShell } from "@/features/auth/components/AuthShell";
import { SignedInState } from "@/features/auth/components/SignedInState";
import { LoginForm } from "@/features/auth/components/login-form/LoginForm";
import { AUTH_COPY } from "@/features/auth/constants";
import { useSession } from "@/shared/hooks/use-session";

// LoginContainer selects the session state and composes the shell with the login form.
export function LoginContainer() {
  const { status, user } = useSession();

  return (
    <AuthShell
      title={AUTH_COPY.login.title}
      subtitle={AUTH_COPY.login.subtitle}
      footerLink={AUTH_COPY.login.footer}
    >
      {status === "authenticated" && user ? (
        <SignedInState username={user.username} />
      ) : (
        <LoginForm />
      )}
    </AuthShell>
  );
}
