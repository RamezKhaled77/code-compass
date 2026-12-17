import { FilePlus2, Keyboard } from "lucide-react";
import Link from "next/link";

import { BackendDialog } from "@/features/judge/components/BackendDialog";
import { Button } from "@/shared/components/ui/button";

export function JudgeHeader({
  connected,
  onBackendChange,
  onShortcutsOpen,
}: {
  connected: boolean;
  onBackendChange: () => void;
  onShortcutsOpen: () => void;
}) {
  return (
    <header className="border-b-[1.5px] border-ink bg-band">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-3 py-3 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center border-[1.5px] border-ink bg-primary font-display text-sm font-bold text-primary-foreground">
            C
          </span>
          <div className="leading-4">
            <div className="font-display text-sm font-bold">CP Judge</div>
            <div className="text-[10px] text-muted-foreground">&amp; Visual Tracer · C++</div>
          </div>
        </div>
        <nav className="flex w-full min-w-0 flex-wrap items-center gap-2 text-xs sm:ml-auto sm:w-auto">
          <span className="chip hidden bg-paper font-mono min-[380px]:inline-flex">
            {connected ? "g++ -g -O0" : "in-browser engine"}
          </span>
          <span className="chip hidden bg-paper font-mono sm:inline-flex">
            {connected ? "gdb mi" : "step tracer"}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={onShortcutsOpen}
            title="Keyboard shortcuts (?)"
          >
            <Keyboard className="size-4" />
            <kbd className="font-mono">?</kbd>
          </Button>
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link href="/problems">
              <FilePlus2 className="size-4" />
              New problem
            </Link>
          </Button>
          <BackendDialog connected={connected} onChange={onBackendChange} />
        </nav>
      </div>
    </header>
  );
}
