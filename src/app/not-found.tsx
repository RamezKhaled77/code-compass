import { Compass, FilePlus2, House } from "lucide-react";
import Link from "next/link";

import { StatusPageShell } from "@/shared/components/error/StatusPageShell";
import { Button } from "@/shared/components/ui/button";

export default function NotFound() {
  return (
    <StatusPageShell
      visualClassName="bg-highlight"
      visual={
        <>
          <div className="flex flex-col items-center" aria-hidden="true">
            <span className="font-display text-7xl font-bold leading-none tracking-[-0.06em] sm:text-8xl">
              404
            </span>
            <span className="mt-5 h-1.5 w-20 bg-primary" />
          </div>
          <Compass
            aria-hidden="true"
            className="absolute bottom-5 right-5 size-7 text-primary"
            strokeWidth={1.75}
          />
        </>
      }
    >
      <h1 className="text-balance font-display text-3xl font-bold sm:text-4xl">Page not found</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button
          asChild
          size="lg"
          className="h-11 border-[1.5px] border-ink px-5 font-semibold shadow-hard-sm transition-all hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <Link href="/">
            <House aria-hidden="true" />
            Go home
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          size="lg"
          className="h-11 border-[1.5px] border-ink bg-paper px-5 font-semibold shadow-hard-sm transition-all hover:-translate-y-0.5 hover:bg-band hover:text-foreground focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <Link href="/problems">
            <FilePlus2 aria-hidden="true" />
            Create a problem
          </Link>
        </Button>
      </div>
    </StatusPageShell>
  );
}
