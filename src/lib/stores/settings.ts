"use client";

import { createLocalStore, useLocalStore } from "./local-store";

export const REALTIME_VOICES = [
  "alloy",
  "ash",
  "ballad",
  "cedar",
  "coral",
  "echo",
  "marin",
  "sage",
  "shimmer",
  "verse",
] as const;
export type RealtimeVoice = (typeof REALTIME_VOICES)[number];

export type MotionPreference = "system" | "reduced" | "full";

export interface Settings {
  clock24h: boolean;
  motion: MotionPreference;
  /** Saved now, applied when voice conversations ship in Stage 3. */
  voice: RealtimeVoice;
}

export const DEFAULT_SETTINGS: Settings = {
  clock24h: true,
  motion: "system",
  voice: "cedar",
};

function parseSettings(raw: unknown): Settings {
  if (!raw || typeof raw !== "object") return DEFAULT_SETTINGS;
  const r = raw as Partial<Record<keyof Settings, unknown>>;
  return {
    clock24h:
      typeof r.clock24h === "boolean" ? r.clock24h : DEFAULT_SETTINGS.clock24h,
    motion:
      r.motion === "system" || r.motion === "reduced" || r.motion === "full"
        ? r.motion
        : DEFAULT_SETTINGS.motion,
    voice: REALTIME_VOICES.includes(r.voice as RealtimeVoice)
      ? (r.voice as RealtimeVoice)
      : DEFAULT_SETTINGS.voice,
  };
}

export const settingsStore = createLocalStore<Settings>(
  "jarvis.settings.v1",
  DEFAULT_SETTINGS,
  parseSettings,
);

export function useSettings() {
  const settings = useLocalStore(settingsStore);
  const update = (patch: Partial<Settings>) =>
    settingsStore.set((prev) => ({ ...prev, ...patch }));
  return [settings, update] as const;
}
