import type { Problem } from "@/shared/types/cp";

/**
 * User-authored problems, stored in localStorage so they survive reloads
 * without needing a backend. Ids are prefixed to never collide with the
 * built-in / backend problem ids.
 */
const KEY = "cpjudge.customProblems";
export const CUSTOM_PREFIX = "custom-";
export const CUSTOM_PROBLEMS_EVENT = "cpjudge:custom-problems";

export const DEFAULT_STARTER = `#include <bits/stdc++.h>
using namespace std;

int main() {
    // your solution here
    return 0;
}
`;

export function isCustomProblem(id: string): boolean {
  return id.startsWith(CUSTOM_PREFIX);
}

export function loadCustomProblems(): Problem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Problem[];
    return Array.isArray(parsed) ? parsed.filter((p) => p && p.id && p.title) : [];
  } catch {
    return [];
  }
}

function persist(list: Problem[]) {
  window.localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(CUSTOM_PROBLEMS_EVENT));
}

export function newCustomId(): string {
  return `${CUSTOM_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function saveCustomProblem(problem: Problem): Problem[] {
  const list = loadCustomProblems();
  const i = list.findIndex((p) => p.id === problem.id);
  if (i >= 0) list[i] = problem;
  else list.push(problem);
  persist(list);
  return list;
}

export function deleteCustomProblem(id: string): Problem[] {
  const list = loadCustomProblems().filter((p) => p.id !== id);
  persist(list);
  return list;
}

export function exportCustomProblems(): string {
  return JSON.stringify(loadCustomProblems(), null, 2);
}

/** Import problems from a JSON array; returns the number imported. */
export function importCustomProblems(json: string): number {
  const parsed = JSON.parse(json) as Problem[];
  if (!Array.isArray(parsed)) throw new Error("Expected a JSON array of problems");
  const list = loadCustomProblems();
  let count = 0;
  for (const raw of parsed) {
    if (!raw?.title) continue;
    const problem: Problem = {
      id: isCustomProblem(raw.id ?? "") ? raw.id : newCustomId(),
      title: String(raw.title),
      difficulty: ["Easy", "Medium", "Hard"].includes(raw.difficulty) ? raw.difficulty : "Easy",
      statement: String(raw.statement ?? ""),
      starter: String(raw.starter ?? DEFAULT_STARTER),
      time_limit_ms: Number(raw.time_limit_ms) || 2000,
      memory_mb: Number(raw.memory_mb) || 256,
      tests: (raw.tests ?? []).map((t) => ({
        input: String(t.input ?? ""),
        expected: String(t.expected ?? ""),
        hidden: Boolean(t.hidden),
      })),
    };
    const i = list.findIndex((p) => p.id === problem.id);
    if (i >= 0) list[i] = problem;
    else list.push(problem);
    count += 1;
  }
  persist(list);
  return count;
}
