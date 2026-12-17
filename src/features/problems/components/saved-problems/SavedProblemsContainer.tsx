import { Plus } from "lucide-react";

import { SavedProblemItem } from "@/features/problems/components/saved-problems/SavedProblemItem";
import { Button } from "@/shared/components/ui/button";
import type { Problem } from "@/shared/types/cp";

// Composes the saved-problem list, empty state, and new-problem action.
export function SavedProblemsContainer({
  list,
  selectedId,
  onDelete,
  onNew,
  onSelect,
}: {
  list: Problem[];
  selectedId: string;
  onDelete: (id: string) => void;
  onNew: () => void;
  onSelect: (problem: Problem) => void;
}) {
  return (
    <aside className="panel-raised min-w-0 self-start overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-band px-3 py-2 font-display text-xs font-bold">
        My problems
        <span className="chip ml-auto bg-paper text-[9px]">{list.length}</span>
      </div>
      <ul>
        {list.map((problem) => (
          <SavedProblemItem
            key={problem.id}
            problem={problem}
            selected={problem.id === selectedId}
            onDelete={onDelete}
            onSelect={onSelect}
          />
        ))}
        {list.length === 0 && (
          <li className="px-3 py-4 text-xs text-muted-foreground">
            Nothing yet — fill the form and save.
          </li>
        )}
      </ul>
      <div className="border-t p-2">
        <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={onNew}>
          <Plus className="size-4" /> New problem
        </Button>
      </div>
    </aside>
  );
}
