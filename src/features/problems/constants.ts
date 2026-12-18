export const LEVELS = ["Easy", "Medium", "Hard"] as const;

// Mirror backend/app/main.py so the backend enforces the same custom-problem caps.
export const MAX_TESTS = 10;
export const MAX_FIELD_CHARS = 1000;
export const MIN_TIME_MS = 100;
export const MAX_TIME_MS = 15_000;
export const MIN_MEMORY_MB = 32;
export const MAX_MEMORY_MB = 2048;
export const DEFAULT_TIME_MS = 2000;
export const DEFAULT_MEMORY_MB = 256;
