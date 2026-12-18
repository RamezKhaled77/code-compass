import { AUTH_COPY } from "@/features/auth/constants";

export function RecoveryCodeDisplay({ code }: { code: string }) {
  return (
    <p className="panel bg-background p-3 text-center sm:p-4">
      <span className="sr-only">{AUTH_COPY.recovery.codeLabel}: </span>
      <code className="select-all break-all font-mono text-lg font-semibold leading-relaxed sm:text-xl sm:tracking-[0.04em]">
        {code}
      </code>
    </p>
  );
}
