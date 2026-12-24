import { Trash2 } from "lucide-react";

import { FieldCount } from "@/features/problems/components/problem-editor/FieldCount";
import type { TestCase } from "@/shared/types/cp";

export function TestCaseEditor({
  test,
  index,
  onPatch,
  onRemove,
}: {
  test: TestCase;
  index: number;
  onPatch: (index: number, patch: Partial<TestCase>) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <div className="panel space-y-2 p-2">
      <div className="flex items-center gap-2 text-xs">
        <span className="font-display font-bold">Test #{index + 1}</span>
        <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground lg:min-h-0">
          <input
            type="checkbox"
            checked={Boolean(test.hidden)}
            onChange={(event) => onPatch(index, { hidden: event.target.checked })}
          />
          hidden
        </label>
        <button
          type="button"
          aria-label={`Remove test ${index + 1}`}
          onClick={() => onRemove(index)}
          className="-m-1.5 grid size-11 cursor-pointer place-items-center text-muted-foreground hover:text-destructive lg:size-8"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <textarea
            aria-label={`Test ${index + 1} input`}
            value={test.input}
            onChange={(event) => onPatch(index, { input: event.target.value })}
            rows={3}
            spellCheck={false}
            placeholder="stdin"
            className="panel w-full resize-y bg-paper p-2 font-mono text-base outline-none focus:ring-2 focus:ring-ring lg:text-xs"
          />
          <div className="flex justify-end">
            <FieldCount length={test.input.length} />
          </div>
        </div>
        <div className="space-y-1">
          <textarea
            aria-label={`Test ${index + 1} expected output`}
            value={test.expected}
            onChange={(event) => onPatch(index, { expected: event.target.value })}
            rows={3}
            spellCheck={false}
            placeholder="expected stdout"
            className="panel w-full resize-y bg-paper p-2 font-mono text-base outline-none focus:ring-2 focus:ring-ring lg:text-xs"
          />
          <div className="flex justify-end">
            <FieldCount length={test.expected.length} />
          </div>
        </div>
      </div>
    </div>
  );
}
