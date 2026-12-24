import { AUTH_ROUTES } from "@/features/auth/constants";

/**
 * Reads the optional ?next= redirect target from the current URL and only
 * accepts app-relative paths, so an external URL cannot redirect off-site.
 */
export function getSafeNextPath(fallback: string = AUTH_ROUTES.home): string {
  if (typeof window === "undefined") return fallback;
  const candidate = new URLSearchParams(window.location.search).get("next");
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  return candidate;
}
