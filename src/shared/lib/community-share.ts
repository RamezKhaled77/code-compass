import type { TraceResponse, Verdict } from "@/shared/types/cp";
import { isCustomProblem } from "@/shared/lib/custom-problems";

export const COMMUNITY_DRAFT_KEY = "cpjudge.community-share";

export type ShareDraft = {
  code: string;
  problemId: string | null;
  problemTitle: string;
  verdict?: Verdict | undefined;
  trace?: TraceResponse | undefined;
  traceNotice?: string | undefined;
};

export function signInLink(path: string) {
  return `/login?next=${encodeURIComponent(path)}`;
}

export function makeShareDraft(
  details: Omit<ShareDraft, "trace" | "traceNotice">,
  trace: TraceResponse | null,
  engine: "browser" | "backend",
): ShareDraft {
  const draft = {
    ...details,
    problemId: details.problemId && !isCustomProblem(details.problemId) ? details.problemId : null,
  };
  if (!trace) return draft;
  if (engine === "browser") {
    return {
      ...draft,
      traceNotice:
        "The approximate browser trace cannot be attached. Generate a trace with the backend to share its steps.",
    };
  }
  const snapshot = { ...trace, source: trace.source ?? details.code };
  delete snapshot.complexity;
  if (
    snapshot.steps.length > 2000 ||
    new TextEncoder().encode(JSON.stringify(snapshot)).length > 512 * 1024
  ) {
    return {
      ...draft,
      traceNotice:
        "This trace exceeds the attachment limit of 2,000 steps or 512 KB. Try tracing a smaller input.",
    };
  }
  return { ...draft, trace: snapshot };
}
