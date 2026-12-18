const BACKEND_URL_STORAGE_KEY = "cpjudge.backend-url";

/** Empty means same-origin, where Next.js proxies /api to FastAPI. */
export function getBackendUrl(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(BACKEND_URL_STORAGE_KEY) ?? "";
}

export function setBackendUrl(url: string) {
  if (typeof window === "undefined") return;
  const clean = url.trim().replace(/\/+$/, "");
  if (clean) window.localStorage.setItem(BACKEND_URL_STORAGE_KEY, clean);
  else window.localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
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
      case 401:
        return `Please sign in to continue.${detail ? ` ${detail}` : ""}`;
      case 404:
        return detail ? `Not found: ${detail}` : "That problem was not found on the backend.";
      case 409:
        return detail ?? "That username is taken.";
      case 413:
        return detail ? `Request too large: ${detail}` : "The request body was too large.";
      case 429:
        return detail ?? "Too many attempts. Try again shortly.";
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
    // Not JSON: show a short snippet of the response instead.
  }
  return body.slice(0, 300);
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getBackendUrl();
  const res = await fetch(`${base}${path}`, {
    ...init,
    credentials: "include",
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new ApiError(res.status, parseDetail(body));
  }
  return (await res.json()) as T;
}
