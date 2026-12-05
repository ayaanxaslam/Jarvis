"use client";

/**
 * Before Stage 4, tasks lived in this browser's localStorage. They are now in
 * Supabase; this module only reads the old list so it can be imported once.
 */
const LEGACY_KEY = "jarvis.tasks.v1";

export interface LegacyTask {
  title: string;
  done: boolean;
}

export function readLegacyTasks(): LegacyTask[] {
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is LegacyTask =>
          !!t && typeof t.title === "string" && typeof t.done === "boolean",
      )
      .map((t) => ({ title: t.title, done: t.done }));
  } catch {
    return [];
  }
}

export function clearLegacyTasks(): void {
  try {
    window.localStorage.removeItem(LEGACY_KEY);
  } catch {
    // ignore
  }
}
