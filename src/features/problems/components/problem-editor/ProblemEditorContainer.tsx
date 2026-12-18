import { ProblemDetailsForm } from "@/features/problems/components/problem-editor/ProblemDetailsForm";
import { ProblemEditorActions } from "@/features/problems/components/problem-editor/ProblemEditorActions";
import { StarterCodeEditor } from "@/features/problems/components/problem-editor/StarterCodeEditor";
import { TestCasesEditor } from "@/features/problems/components/problem-editor/TestCasesEditor";
import type { Problem, TestCase } from "@/shared/types/cp";

// Composes problem metadata, test cases, starter code, and save actions.
export function ProblemEditorContainer({
  dirty,
  draft,
  onAddTest,
  onPatch,
  onPatchTest,
  onRemoveTest,
  onSave,
}: {
  dirty: boolean;
  draft: Problem;
  onAddTest: () => void;
  onPatch: (patch: Partial<Problem>) => void;
  onPatchTest: (index: number, patch: Partial<TestCase>) => void;
  onRemoveTest: (index: number) => void;
  onSave: () => void;
}) {
  return (
    <section className="min-w-0 space-y-4">
      <ProblemDetailsForm draft={draft} onPatch={onPatch} />
      <TestCasesEditor
        tests={draft.tests ?? []}
        onAddTest={onAddTest}
        onPatchTest={onPatchTest}
        onRemoveTest={onRemoveTest}
      />
      <StarterCodeEditor starter={draft.starter} onChange={(starter) => onPatch({ starter })} />
      <ProblemEditorActions dirty={dirty} onSave={onSave} />
    </section>
  );
}
