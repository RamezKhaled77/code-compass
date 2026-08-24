import type { Problem, SubmissionResponse, TraceResponse } from "./cp-types";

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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getBackendUrl();
  if (!base) throw new BackendNotConfigured();
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}${body ? ` — ${body.slice(0, 300)}` : ""}`);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => request<{ ok: boolean }>("/api/health"),
  problems: () => request<Problem[]>("/api/problems"),
  problem: (id: string) => request<Problem>(`/api/problems/${id}`),
  submit: (code: string, problemId: string) =>
    request<SubmissionResponse>("/api/submissions", {
      method: "POST",
      body: JSON.stringify({ code, problem_id: problemId }),
    }),
  trace: (code: string, input: string, maxSteps = 2000) =>
    request<TraceResponse>("/api/trace", {
      method: "POST",
      body: JSON.stringify({ code, input, max_steps: maxSteps }),
    }),
};
