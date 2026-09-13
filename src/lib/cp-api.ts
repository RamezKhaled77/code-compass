import type { Problem, SubmissionResponse, TestCase, TraceResponse } from "./cp-types";
import { isCustomProblem } from "./custom-problems";

const STORAGE_KEY = "cpjudge.backend-url";

export function getBackendUrl(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(STORAGE_KEY) ?? "";
}

export function setBackendUrl(url: string) {
  if (typeof window === "undefined") return;
  const clean = url.trim().replace(/\/+$/, "");
  if (clean) window.localStorage.setItem(STORAGE_KEY, clean);
  else window.localStorage.removeItem(STORAGE_KEY);
}

export class BackendNotConfigured extends Error {
  constructor() {
    super(
      "No execution backend configured. Start the FastAPI backend (see backend/README.md) and set its URL under Backend.",
    );
  }
}

/** A structured error response from the backend: {"detail": "..."} + status. */
export class ApiError extends Error {
  status: number;
  detail: string | null;

  constructor(status: number, detail: string | null) {
    super(ApiError.friendlyMessage(status, detail));
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }

  /** Map the backend's structured error contract to readable user copy.
   *  400/413 details are written to be user-readable, so they pass through. */
  private static friendlyMessage(status: number, detail: string | null): string {
    const suffix = detail ? ` — ${detail}` : "";
    switch (status) {
      case 400:
        return detail
          ? `The request was rejected: ${detail}`
          : "The request was rejected by the backend.";
      case 404:
        return detail ? `Not found: ${detail}` : "That problem was not found on the backend.";
      case 413:
        return detail ? `Request too large: ${detail}` : "The request body was too large.";
      case 503:
        return `The sandboxed execution service is currently unavailable${suffix}`;
      case 500:
        return `The backend hit an unexpected internal error. Check its logs for details${suffix}`;
      default:
        return detail ? `Backend error ${status}: ${detail}` : `Backend error ${status}.`;
    }
  }
}

function parseDetail(body: string): string | null {
  if (!body) return null;
  try {
    const parsed = JSON.parse(body) as { detail?: unknown };
    if (typeof parsed?.detail === "string" && parsed.detail.trim()) {
      return parsed.detail.trim();
    }
  } catch {
    /* not JSON — fall through to the raw snippet */
  }
  return body.slice(0, 300);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getBackendUrl();
  if (!base) throw new BackendNotConfigured();
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new ApiError(res.status, parseDetail(body));
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => request<{ ok: boolean }>("/api/health"),
  problems: () => request<Problem[]>("/api/problems"),
  problem: (id: string) => request<Problem>(`/api/problems/${id}`),
  submit: (code: string, problemId: string, starter?: string, tests?: TestCase[]) =>
    request<SubmissionResponse>("/api/submissions", {
      method: "POST",
      body: JSON.stringify({ code, problem_id: problemId, starter, tests }),
    }),
  trace: (code: string, input: string, maxSteps = 2000) =>
    request<TraceResponse>("/api/trace", {
      method: "POST",
      body: JSON.stringify({ code, input, max_steps: maxSteps }),
    }),
};

/**
 * Engine facade used by the UI.
 *
 * When a Docker backend is connected it wins — that path is real g++ / GDB.
 * Otherwise everything runs in the browser through the built-in interpreter,
 * so Judge and Trace work with no setup at all.
 */
export const engine = {
  async submit(
    code: string,
    problem: Problem,
    useBackend: boolean,
  ): Promise<{ result: SubmissionResponse; engine: "backend" | "browser" }> {
    if (useBackend && getBackendUrl()) {
      const starter = isCustomProblem(problem.id) ? problem.starter : undefined;
      const tests = isCustomProblem(problem.id) ? problem.tests : undefined;
      return { result: await api.submit(code, problem.id, starter, tests), engine: "backend" };
    }
    const { judgeCode } = await import("./cpp-interpreter");
    return { result: judgeCode(code, problem.tests ?? []), engine: "browser" };
  },
  async trace(
    code: string,
    input: string,
    useBackend: boolean,
    maxSteps = 2000,
  ): Promise<{ result: TraceResponse; engine: "backend" | "browser" }> {
    if (useBackend && getBackendUrl()) {
      return { result: await api.trace(code, input, maxSteps), engine: "backend" };
    }
    const { traceCode } = await import("./cpp-interpreter");
    return { result: traceCode(code, input, maxSteps), engine: "browser" };
  },
};
