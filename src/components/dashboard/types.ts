import type { VoicePhase } from "@/hooks/useVoiceAssistant";

export type AssistantState =
  | "offline"
  | "starting"
  | "sleeping"
  | "waking"
  | "listening"
  | "thinking"
  | "speaking"
  | "muted"
  | "error";

export function deriveAssistantState(v: {
  phase: VoicePhase;
  muted: boolean;
  userSpeaking: boolean;
  assistantSpeaking: boolean;
}): AssistantState {
  if (v.muted && (v.phase === "sleeping" || v.phase === "conversing")) return "muted";
  switch (v.phase) {
    case "off":
      return "offline";
    case "starting":
      return "starting";
    case "sleeping":
      return "sleeping";
    case "connecting":
      return "waking";
    case "conversing":
      if (v.assistantSpeaking) return "speaking";
      if (v.userSpeaking) return "listening";
      return "thinking";
    case "error":
      return "error";
  }
}

export const STATE_LABEL: Record<AssistantState, string> = {
  offline: "Standby · mic off",
  starting: "Starting up…",
  sleeping: "Say “Hey Jarvis”",
  waking: "Waking up…",
  listening: "Listening",
  thinking: "In conversation",
  speaking: "Speaking",
  muted: "Muted",
  error: "Needs attention",
};
