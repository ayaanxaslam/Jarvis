/** Voices accepted by the OpenAI Realtime API (gpt-realtime-2.1). */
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

export function isRealtimeVoice(v: unknown): v is RealtimeVoice {
  return REALTIME_VOICES.includes(v as RealtimeVoice);
}

/** The exact opening line JARVIS speaks when woken. */
export const WAKE_GREETING = "Hi, sir.";
