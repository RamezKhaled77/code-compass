"use client";

import { ProblemsHeader } from "@/features/problems/components/ProblemsHeader";
import { ProblemsIntro } from "@/features/problems/components/ProblemsIntro";
import { ProblemEditorContainer } from "@/features/problems/components/problem-editor/ProblemEditorContainer";
import { SavedProblemsContainer } from "@/features/problems/components/saved-problems/SavedProblemsContainer";
import { useProblemAuthor } from "@/features/problems/hooks/useProblemAuthor";

// Composes saved-problem navigation and the local problem-authoring workspace.
export function ProblemsContainer() {
  const author = useProblemAuthor();

  return (
    <main className="min-h-screen bg-background">
      <ProblemsHeader onImport={author.importFile} onExport={author.exportAll} />
      <div className="mx-auto max-w-7xl space-y-4 px-3 py-5 sm:px-4 sm:py-6">
        <ProblemsIntro />
        <div className="grid items-start gap-4 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)]">
          <SavedProblemsContainer
            list={author.list}
            selectedId={author.draft.id}
            onDelete={author.remove}
            onNew={author.newProblem}
            onSelect={author.selectProblem}
          />
          <ProblemEditorContainer
            dirty={author.dirty}
            draft={author.draft}
            onAddTest={author.addTest}
            onPatch={author.patch}
            onPatchTest={author.patchTest}
            onRemoveTest={author.removeTest}
            onSave={author.save}
          />
        </div>
      </div>
    </main>
  );
}
