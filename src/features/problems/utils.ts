import { DEFAULT_MEMORY_MB, DEFAULT_TIME_MS } from "@/features/problems/constants";
import { DEFAULT_STARTER, newCustomId } from "@/shared/lib/custom-problems";
import type { Problem } from "@/shared/types/cp";

export function createEmptyProblem(): Problem {
  return {
    id: newCustomId(),
    title: "",
    difficulty: "Easy",
    statement: "",
    starter: DEFAULT_STARTER,
    time_limit_ms: DEFAULT_TIME_MS,
    memory_mb: DEFAULT_MEMORY_MB,
    tests: [{ input: "", expected: "" }],
  };
}
