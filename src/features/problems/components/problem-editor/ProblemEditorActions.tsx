import { Save } from "lucide-react";
import Link from "next/link";

import { Button } from "@/shared/components/ui/button";

export function ProblemEditorActions({ dirty, onSave }: { dirty: boolean; onSave: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button className="gap-1.5" onClick={onSave}>
        <Save className="size-4" /> Save problem
      </Button>
      {dirty && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
      <Link
        href="/judge"
        className="ml-auto inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4 lg:min-h-0"
      >
        Go solve it →
      </Link>
    </div>
  );
}
