"use client";

import { useSyncExternalStore } from "react";

// One shared 1-second ticker for every component that shows the time.
let now: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearInterval(timer);
  };
}

/**
 * Current time in ms, or null during server render / hydration.
 * Rendering "now" on the server would be stale and mismatch on hydration,
 * so the UI shows a placeholder until the browser takes over.
 */
export function useClock(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => null,
  );
}
