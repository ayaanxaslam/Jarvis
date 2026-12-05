import type { MicStatus } from "@/hooks/useMicrophone";

export type AssistantState =
  | "standby"
  | "requesting"
  | "listening"
  | "muted"
  | "error";

export function deriveAssistantState(
  mic: MicStatus,
  muted: boolean,
): AssistantState {
  switch (mic) {
    case "live":
      return muted ? "muted" : "listening";
    case "requesting":
      return "requesting";
    case "denied":
    case "unsupported":
    case "error":
      return "error";
    default:
      return "standby";
  }
}

export const STATE_LABEL: Record<AssistantState, string> = {
  standby: "Standby",
  requesting: "Awaiting mic permission",
  listening: "Mic test · live",
  muted: "Mic test · muted",
  error: "Microphone unavailable",
};

export const MIC_ERROR_TEXT: Partial<Record<MicStatus, string>> = {
  denied:
    "Microphone permission was denied. Allow it in your browser's site settings and try again.",
  unsupported: "This browser does not support microphone capture.",
  error: "Could not start the microphone. Check that an input device is connected.",
};
