import { ATTEMPT_DRAFTS_KEY } from "@/features/competition/constants";

export function formatPoints(points: number): string {
  return new Intl.NumberFormat("en-US").format(points);
}

/** mm:ss for attempt timers and quiz countdowns; hours included when needed. */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const mm = hours > 0 ? String(minutes).padStart(2, "0") : String(minutes);
  return `${hours > 0 ? `${hours}:` : ""}${mm}:${String(rest).padStart(2, "0")}`;
}

export function secondsUntil(isoDate: string, now: number): number {
  return Math.max(0, Math.floor((new Date(isoDate).getTime() - now) / 1000));
}

export function elapsedSeconds(startedAt: string, now: number): number {
  return Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
}

/** "2h 14m" for the daily reset band; switches to "14m 30s" under an hour. */
export function formatResetCountdown(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function loadAttemptDrafts(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ATTEMPT_DRAFTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}

export function saveAttemptDraft(attemptId: string, code: string): void {
  if (typeof window === "undefined") return;
  try {
    const drafts = loadAttemptDrafts();
    drafts[attemptId] = code;
    // Keep only the most recent drafts so storage cannot grow unbounded.
    const entries = Object.entries(drafts).slice(-20);
    window.localStorage.setItem(ATTEMPT_DRAFTS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Storage is a convenience, never a blocker for submitting.
  }
}
