import { AlertTriangle, ChevronDown } from "lucide-react";
import { useState } from "react";

import { VerdictBadge } from "./VerdictBadge";
import { VERDICT_LABEL, type SubmissionResponse, type TestResult } from "@/lib/cp-types";

function Diff({ result }: { result: TestResult }) {
  const expected = (result.expected ?? "").split("\n");
  const actual = (result.actual ?? "").split("\n");
  const rows = Math.max(expected.length, actual.length);

  return (
    <div className="grid grid-cols-2 gap-2 text-xs">
      {(["Expected", "Actual"] as const).map((label, col) => (
        <div key={label} className="panel overflow-hidden">
          <div className="border-b bg-band px-2 py-1 font-semibold">{label}</div>
          <pre className="max-h-48 overflow-auto p-2 font-mono leading-5">
            {Array.from({ length: rows }, (_, i) => {
              const mine = (col === 0 ? expected : actual)[i] ?? "";
              const other = (col === 0 ? actual : expected)[i] ?? "";
              const bad = mine.trimEnd() !== other.trimEnd();
              return (
                <div
                  key={i}
                  className={bad ? "bg-primary/15 -mx-2 px-2" : "-mx-2 px-2"}
                >
                  <span className="mr-2 select-none text-muted-foreground">
                    {String(i + 1).padStart(2, " ")}
                  </span>
                  {mine || " "}
                </div>
              );
            })}
          </pre>
        </div>
      ))}
    </div>
  );
}

function TestRow({ result }: { result: TestResult }) {
  const [open, setOpen] = useState(result.status === "WA");
  const expandable = result.status !== "AC" && !result.hidden;

  return (
    <div className="panel overflow-hidden">
      <button
        type="button"
        onClick={() => expandable && setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-3 py-2 text-left"
      >
        <span className="font-mono text-xs text-muted-foreground">
          #{result.index + 1}
        </span>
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
          {result.status === "WA" && <Diff result={result} />}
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

export function VerdictPanel({ data }: { data: SubmissionResponse }) {
  const passed = data.results.filter((r) => r.status === "AC").length;

  if (data.verdict === "CE") {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <VerdictBadge verdict="CE" full />
          <span className="text-xs text-muted-foreground">g++ rejected the source</span>
        </div>
        <pre className="panel max-h-72 overflow-auto p-3 font-mono text-xs whitespace-pre-wrap">
          {data.compiler_output || "No compiler output."}
        </pre>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <VerdictBadge verdict={data.verdict} full />
        <span className="text-xs text-muted-foreground">
          {passed}/{data.results.length} test cases passed
        </span>
      </div>
      {data.compiler_output?.trim() && (
        <div className="panel flex gap-2 p-2 text-xs">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <pre className="overflow-auto font-mono whitespace-pre-wrap">
            {data.compiler_output.trim()}
          </pre>
        </div>
      )}
      <div className="space-y-2">
        {data.results.map((r) => (
          <TestRow key={r.index} result={r} />
        ))}
      </div>
    </div>
  );
}
