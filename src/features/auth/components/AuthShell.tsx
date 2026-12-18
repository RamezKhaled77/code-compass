import type { ReactNode } from "react";

import { AuthLink } from "@/features/auth/components/AuthLink";
import { BackendOverrideNotice } from "@/features/auth/components/BackendOverrideNotice";
import { AUTH_COPY } from "@/features/auth/constants";
import type { AuthFooterLink } from "@/features/auth/types";
import { StatusPageShell } from "@/shared/components/error/StatusPageShell";
import { BrandMark } from "@/shared/components/layout/BrandMark";

type AuthShellProps = {
  title: string;
  subtitle: string;
  footerLink: AuthFooterLink;
  children: ReactNode;
};

export function AuthShell({ title, subtitle, footerLink, children }: AuthShellProps) {
  return (
    <StatusPageShell
      visualClassName="bg-band"
      visual={
        <div className="flex w-full max-w-xs flex-col items-start">
          <BrandMark size="md" />
          <p className="mt-9 text-balance font-display text-3xl font-bold leading-tight">
            {AUTH_COPY.shell.visualTitle}
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {AUTH_COPY.shell.visualDescription}
          </p>
          <span className="chip mt-7 bg-paper font-mono">{AUTH_COPY.shell.environmentLabel}</span>
        </div>
      }
    >
      <h1 className="text-balance font-display text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{subtitle}</p>
      <div className="mt-6">
        <BackendOverrideNotice />
        {children}
      </div>
      <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
        {footerLink.prompt} <AuthLink href={footerLink.href}>{footerLink.label}</AuthLink>
      </p>
    </StatusPageShell>
  );
}
