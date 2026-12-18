"use client";

import type { LevelQuestion } from "@/features/competition/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

export function QuestionReviewDialog({
  question,
  onClose,
}: {
  question: LevelQuestion | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={question !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto border-[1.5px] border-ink bg-paper">
        {question && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">
                {String(question.position).padStart(2, "0")} · {question.title}
              </DialogTitle>
              <DialogDescription>
                {question.status === "solved" ? "Solved" : "Attempted"} · {question.points} points
              </DialogDescription>
            </DialogHeader>
            {question.review && (
              <div className="space-y-4 text-sm">
                <p className="whitespace-pre-line text-muted-foreground">
                  {question.review.statement}
                </p>
                <div>
                  <h3 className="font-display text-sm font-bold">Your starting code</h3>
                  <pre className="mt-2 max-h-48 overflow-auto border-[1.5px] border-ink bg-background p-3 font-mono text-xs">
                    {question.review.starter}
                  </pre>
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold">Reference solution</h3>
                  <pre className="mt-2 max-h-64 overflow-auto border-[1.5px] border-ink bg-background p-3 font-mono text-xs">
                    {question.review.solution}
                  </pre>
                </div>
                <p className="text-muted-foreground">{question.review.explanation}</p>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
