"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { VerdictBadge } from "@/features/judge/components/verdict-panel/VerdictBadge";
import { VerdictDiff } from "@/features/judge/components/verdict-panel/VerdictDiff";
import { VERDICT_LABEL, type TestResult } from "@/shared/types/cp";

export function VerdictTestRow({ result }: { result: TestResult }) {
  const [open, setOpen] = useState(result.status === "WA");
  const expandable = result.status !== "AC" && !result.hidden;

  return (
    <div className="panel overflow-hidden">
      <button
        type="button"
        onClick={() => expandable && setOpen((current) => !current)}
        className="flex min-h-11 w-full flex-wrap items-center gap-2 px-3 py-2 text-left sm:gap-3"
      >
        <span className="font-mono text-xs text-muted-foreground">#{result.index + 1}</span>
        <VerdictBadge verdict={result.status} />
        <span className="text-xs text-muted-foreground">
          {result.hidden ? "hidden test" : VERDICT_LABEL[result.status]}
        </span>
        {result.status === "RE" && (
          <span className="font-mono text-xs">exit {result.exit_code}</span>
        )}
        {expandable && (
          <ChevronDown
            className={`ml-auto size-4 transition-transform ${open ? "rotate-180" : ""}`}
          />
        )}
      </button>
      {open && expandable && (
        <div className="space-y-2 border-t bg-muted/60 p-3">
          <div className="text-xs font-semibold">Input</div>
          <pre className="panel max-h-24 overflow-auto p-2 font-mono text-xs">
            {result.input || "(empty)"}
          </pre>
          {result.status === "WA" && <VerdictDiff result={result} />}
          {result.stderr && (
            <>
              <div className="text-xs font-semibold">stderr</div>
              <pre className="panel max-h-32 overflow-auto p-2 font-mono text-xs text-primary">
                {result.stderr}
              </pre>
            </>
          )}
        </div>
      )}
    </div>
  );
}
