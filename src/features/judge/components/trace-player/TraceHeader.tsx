import { X } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

export function TraceHeader({
  subtitle,
  problemTitle,
  onClose,
}: {
  subtitle: string;
  problemTitle?: string | undefined;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border-b bg-paper px-3 py-2">
      <h2 className="text-sm font-bold">Trace player</h2>
      {problemTitle && (
        <span
          className="chip max-w-[16rem] truncate bg-band font-mono text-[10px]"
          title={`Trace of: ${problemTitle}`}
        >
          {problemTitle}
        </span>
      )}
      <span className="font-mono text-xs text-muted-foreground">{subtitle}</span>
      <Button
        size="icon"
        variant="ghost"
        className="ml-auto"
        onClick={onClose}
        aria-label="Close trace"
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
