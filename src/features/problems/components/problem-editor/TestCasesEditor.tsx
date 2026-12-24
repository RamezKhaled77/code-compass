import { Plus } from "lucide-react";

import { TestCaseEditor } from "@/features/problems/components/problem-editor/TestCaseEditor";
import {
  MAX_FIELD_CHARS,
  MAX_MEMORY_MB,
  MAX_TESTS,
  MAX_TIME_MS,
  MIN_MEMORY_MB,
  MIN_TIME_MS,
} from "@/features/problems/constants";
import { Button } from "@/shared/components/ui/button";
import type { TestCase } from "@/shared/types/cp";

export function TestCasesEditor({
  tests,
  onAddTest,
  onPatchTest,
  onRemoveTest,
}: {
  tests: TestCase[];
  onAddTest: () => void;
  onPatchTest: (index: number, patch: Partial<TestCase>) => void;
  onRemoveTest: (index: number) => void;
}) {
  return (
    <div className="panel-raised overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-band px-3 py-2 font-display text-xs font-bold">
        Test cases
        <span className="chip ml-auto bg-paper text-[9px]">
          {tests.length}/{MAX_TESTS}
        </span>
      </div>
      <p className="border-b bg-muted/60 px-3 py-1.5 text-[11px] text-muted-foreground">
        Up to {MAX_TESTS} test cases, each stdin/expected field ≤ {MAX_FIELD_CHARS} characters. Time
        limit {MIN_TIME_MS}–{MAX_TIME_MS} ms, memory {MIN_MEMORY_MB}–{MAX_MEMORY_MB} MB — the
        backend enforces the same limits again on Run.
      </p>
      <div className="space-y-3 p-3">
        {tests.map((test, index) => (
          <TestCaseEditor
            key={index}
            test={test}
            index={index}
            onPatch={onPatchTest}
            onRemove={onRemoveTest}
          />
        ))}
        <Button size="sm" variant="outline" className="gap-1.5" onClick={onAddTest}>
          <Plus className="size-4" /> Add test case
        </Button>
      </div>
    </div>
  );
}
