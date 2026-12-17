import { apiRequest } from "@/services/api";
import { isCustomProblem } from "@/shared/lib/custom-problems";
import type { Problem, SubmissionResponse, TestCase, TraceResponse } from "@/shared/types/cp";

export const api = {
  health: () => apiRequest<{ ok: boolean }>("/api/health"),
  problems: () => apiRequest<Problem[]>("/api/problems"),
  problem: (id: string) => apiRequest<Problem>(`/api/problems/${id}`),
  submit: (code: string, problemId: string, starter?: string, tests?: TestCase[]) =>
    apiRequest<SubmissionResponse>("/api/submissions", {
      method: "POST",
      body: JSON.stringify({ code, problem_id: problemId, starter, tests }),
    }),
  trace: (code: string, input: string, maxSteps = 2000) =>
    apiRequest<TraceResponse>("/api/trace", {
      method: "POST",
      body: JSON.stringify({ code, input, max_steps: maxSteps }),
      signal: AbortSignal.timeout(210_000),
    }),
};

/**
 * A healthy backend (same-origin proxy or a browser override) wins. Otherwise
 * the dynamically loaded interpreter keeps judging and tracing available.
 */
export const engine = {
  async submit(
    code: string,
    problem: Problem,
    useBackend: boolean,
  ): Promise<{ result: SubmissionResponse; engine: "backend" | "browser" }> {
    if (useBackend) {
      const starter = isCustomProblem(problem.id) ? problem.starter : undefined;
      const tests = isCustomProblem(problem.id) ? problem.tests : undefined;
      return { result: await api.submit(code, problem.id, starter, tests), engine: "backend" };
    }
    const { judgeCode } = await import("@/shared/lib/cpp-interpreter");
    return { result: judgeCode(code, problem.tests ?? []), engine: "browser" };
  },
  async trace(
    code: string,
    input: string,
    useBackend: boolean,
    maxSteps = 2000,
  ): Promise<{ result: TraceResponse; engine: "backend" | "browser" }> {
    if (useBackend) {
      return { result: await api.trace(code, input, maxSteps), engine: "backend" };
    }
    const { traceCode } = await import("@/shared/lib/cpp-interpreter");
    return { result: traceCode(code, input, maxSteps), engine: "browser" };
  },
};
