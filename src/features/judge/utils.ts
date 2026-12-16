import { DRAFTS_KEY, TRACE_SESSION_KEY } from "@/features/judge/constants";
import type { TraceSession } from "@/features/judge/types";

/** Keep the open trace (and the problem it belongs to) across reloads. */
export function storeTraceSession(session: TraceSession | null) {
  try {
    if (session) window.sessionStorage.setItem(TRACE_SESSION_KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(TRACE_SESSION_KEY);
  } catch {
    // Storage full or unavailable: the trace just stays in memory.
  }
}

export function loadDrafts(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(DRAFTS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
