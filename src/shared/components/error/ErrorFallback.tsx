import { House, RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { StatusPageShell } from "@/shared/components/error/StatusPageShell";
import { Button } from "@/shared/components/ui/button";

export function ErrorFallback({ onReset }: { onReset: () => void }) {
  return (
    <StatusPageShell
      visualClassName="bg-primary"
      visual={
        <div className="grid size-28 place-items-center border-[1.5px] border-ink bg-paper shadow-hard">
          <TriangleAlert aria-hidden="true" className="size-12 text-primary" strokeWidth={1.75} />
        </div>
      }
    >
      <h1 className="text-balance font-display text-3xl font-bold sm:text-4xl">
        This page didn&apos;t load
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
        Something went wrong on our end. You can try refreshing or head back home.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button
          type="button"
          size="lg"
          onClick={onReset}
          className="h-11 border-[1.5px] border-ink px-5 font-semibold shadow-hard-sm transition-all hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <RotateCcw aria-hidden="true" />
          Try again
        </Button>
        <Button
          asChild
          variant="outline"
          size="lg"
          className="h-11 border-[1.5px] border-ink bg-paper px-5 font-semibold shadow-hard-sm transition-all hover:-translate-y-0.5 hover:bg-band hover:text-foreground focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <Link href="/">
            <House aria-hidden="true" />
            Go home
          </Link>
        </Button>
      </div>
    </StatusPageShell>
  );
}
