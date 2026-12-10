import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function sanitizeInstituteNextPath(
  raw: string | null | undefined,
  fallback = "/institute/student",
): string {
  if (!raw) return fallback;
  let candidate = raw.trim();
  try {
    candidate = decodeURIComponent(candidate).trim();
  } catch {
    return fallback;
  }
  if (
    !candidate.startsWith("/institute") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)
  ) {
    return fallback;
  }
  if (
    candidate !== "/institute" &&
    !candidate.startsWith("/institute/") &&
    !candidate.startsWith("/institute?")
  ) {
    return fallback;
  }
  return candidate;
}
