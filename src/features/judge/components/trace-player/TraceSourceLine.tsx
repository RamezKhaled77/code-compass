import type { RefObject } from "react";

import { cn } from "@/shared/utils";

export function TraceSourceLine({
  line,
  text,
  active,
  lineRef,
}: {
  line: number;
  text: string;
  active: boolean;
  lineRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={active ? lineRef : undefined}
      className={cn("flex gap-3 px-3", active && "trace-line-active")}
    >
      <span className="w-8 shrink-0 select-none text-right text-muted-foreground">{line}</span>
      <span className="whitespace-pre">{text || " "}</span>
    </div>
  );
}
