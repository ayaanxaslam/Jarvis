"use client";

import { useSyncExternalStore } from "react";
import type { MotionPreference } from "@/lib/stores/settings";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(listener: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", listener);
  return () => mql.removeEventListener("change", listener);
}

/** Combines the OS setting with the user's in-app preference. */
export function useReducedMotion(preference: MotionPreference): boolean {
  const systemReduced = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  if (preference === "reduced") return true;
  if (preference === "full") return false;
  return systemReduced;
}
