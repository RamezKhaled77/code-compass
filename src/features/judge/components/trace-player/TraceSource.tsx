import type { RefObject } from "react";

import { TraceSourceLine } from "@/features/judge/components/trace-player/TraceSourceLine";

export function TraceSource({
  lines,
  activeLine,
  lineRef,
  sourceRef,
}: {
  lines: string[];
  activeLine: number;
  lineRef: RefObject<HTMLDivElement | null>;
  sourceRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={sourceRef}
      className="h-[24rem] overflow-auto border-b bg-paper sm:h-[28rem] lg:border-b-0 lg:border-r"
    >
      <pre className="py-2 font-mono text-xs leading-6">
        {lines.map((text, index) => {
          const line = index + 1;
          return (
            <TraceSourceLine
              key={line}
              line={line}
              text={text}
              active={line === activeLine}
              lineRef={lineRef}
            />
          );
        })}
      </pre>
    </div>
  );
}
