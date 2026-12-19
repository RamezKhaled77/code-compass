import type { ReactNode } from "react";
import { X } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

export function TraceHeader({
  subtitle,
  problemTitle,
  onClose,
  actions,
}: {
  subtitle: string;
  problemTitle?: string | undefined;
  onClose?: (() => void) | undefined;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b bg-paper px-3 py-2">
      <h2 className="text-sm font-bold">Trace player</h2>
      {problemTitle && (
        <span
          className="chip hidden max-w-[10rem] truncate bg-band font-mono text-[10px] min-[420px]:inline-flex sm:max-w-[16rem]"
          title={`Trace of: ${problemTitle}`}
        >
          {problemTitle}
        </span>
      )}
      <span className="order-last w-full min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground sm:order-none sm:w-auto sm:text-xs">
        {subtitle}
      </span>
      {actions}
      {onClose && (
        <Button
          size="icon"
          variant="ghost"
          className="-mr-1 ml-auto shrink-0"
          onClick={onClose}
          aria-label="Close trace"
        >
          <X className="size-4" />
        </Button>
      )}
    </div>
  );
}
