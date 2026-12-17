import {
  DEFAULT_MEMORY_MB,
  DEFAULT_TIME_MS,
  LEVELS,
  MAX_MEMORY_MB,
  MAX_TIME_MS,
  MIN_MEMORY_MB,
  MIN_TIME_MS,
} from "@/features/problems/constants";
import type { Problem } from "@/shared/types/cp";
import { cn } from "@/shared/utils";

export function ProblemDetailsForm({
  draft,
  onPatch,
}: {
  draft: Problem;
  onPatch: (patch: Partial<Problem>) => void;
}) {
  return (
    <div className="panel-raised space-y-3 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="p-title" className="font-display text-xs font-bold">
            Title
          </label>
          <input
            id="p-title"
            value={draft.title}
            onChange={(event) => onPatch({ title: event.target.value })}
            placeholder="e.g. Count vowels"
            className="panel w-full p-2 text-base outline-none focus:ring-2 focus:ring-ring lg:text-xs"
          />
        </div>
        <div className="space-y-1">
          <span className="block font-display text-xs font-bold">Difficulty</span>
          <div className="flex flex-wrap gap-1.5">
            {LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => onPatch({ difficulty: level })}
                className={cn(
                  "chip min-h-11 cursor-pointer px-3 lg:min-h-0",
                  draft.difficulty === level ? "bg-primary text-primary-foreground" : "bg-paper",
                )}
              >
                {level}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="p-statement" className="font-display text-xs font-bold">
          Statement
        </label>
        <textarea
          id="p-statement"
          value={draft.statement}
          onChange={(event) => onPatch({ statement: event.target.value })}
          rows={3}
          placeholder="Describe the input format and what to print."
          className="panel w-full resize-y p-2 text-base outline-none focus:ring-2 focus:ring-ring lg:text-xs"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="p-time" className="font-display text-xs font-bold">
            Time limit (ms)
          </label>
          <input
            id="p-time"
            type="number"
            min={MIN_TIME_MS}
            max={MAX_TIME_MS}
            step={100}
            value={draft.time_limit_ms}
            onChange={(event) =>
              onPatch({ time_limit_ms: Number(event.target.value) || DEFAULT_TIME_MS })
            }
            className="panel w-full p-2 font-mono text-base outline-none focus:ring-2 focus:ring-ring lg:text-xs"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="p-mem" className="font-display text-xs font-bold">
            Memory limit (MB)
          </label>
          <input
            id="p-mem"
            type="number"
            min={MIN_MEMORY_MB}
            max={MAX_MEMORY_MB}
            step={16}
            value={draft.memory_mb}
            onChange={(event) =>
              onPatch({ memory_mb: Number(event.target.value) || DEFAULT_MEMORY_MB })
            }
            className="panel w-full p-2 font-mono text-base outline-none focus:ring-2 focus:ring-ring lg:text-xs"
          />
        </div>
      </div>
    </div>
  );
}
