/**
 * Single source of truth for which capabilities are actually implemented.
 * The UI reads this to disable unbuilt features and label them honestly.
 * Flip `available` only when the feature is built and tested.
 */
export const CURRENT_STAGE = 1;

export type CapabilityId =
  | "textChat"
  | "voice"
  | "memory"
  | "tasksCloud"
  | "calendar"
  | "webSearch"
  | "files"
  | "summarise";

export interface Capability {
  label: string;
  stage: number;
  available: boolean;
}

export const CAPABILITIES: Record<CapabilityId, Capability> = {
  textChat: { label: "Text conversation", stage: 2, available: false },
  summarise: { label: "Summarise", stage: 2, available: false },
  voice: { label: "Voice conversation", stage: 3, available: false },
  memory: { label: "Persistent memory", stage: 4, available: false },
  tasksCloud: { label: "Task sync", stage: 4, available: false },
  calendar: { label: "Calendar", stage: 5, available: false },
  webSearch: { label: "Web search", stage: 5, available: false },
  files: { label: "File analysis", stage: 5, available: false },
};
