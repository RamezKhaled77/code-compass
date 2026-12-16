import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/shared/utils";

type StatusPageShellProps = {
  children: ReactNode;
  visual: ReactNode;
  visualClassName: string;
};

export function StatusPageShell({ children, visual, visualClassName }: StatusPageShellProps) {
  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,color-mix(in_oklab,var(--ink)_6%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--ink)_6%,transparent)_1px,transparent_1px)] [background-size:28px_28px]"
      />

      <header className="relative border-b-[1.5px] border-ink bg-band">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-band"
          >
            <span className="grid size-9 place-items-center border-[1.5px] border-ink bg-primary font-display text-sm font-bold text-primary-foreground shadow-hard-sm transition-transform group-hover:-translate-y-0.5">
              C
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="font-display text-sm font-bold leading-none">CP Judge</span>
              <span className="text-[10px] leading-none text-muted-foreground">
                &amp; Visual Tracer · C++
              </span>
            </span>
          </Link>
        </div>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
        <section className="panel-raised grid w-full max-w-4xl overflow-hidden md:grid-cols-[0.85fr_1.15fr]">
          <div
            className={cn(
              "relative flex min-h-52 items-center justify-center overflow-hidden border-b-[1.5px] border-ink p-8 md:min-h-80 md:border-b-0 md:border-r-[1.5px]",
              visualClassName,
            )}
          >
            {visual}
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-9">{children}</div>
        </section>
      </main>
    </div>
  );
}
