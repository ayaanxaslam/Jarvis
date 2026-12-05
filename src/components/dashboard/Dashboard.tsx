"use client";

import { useState } from "react";
import { useMicrophone } from "@/hooks/useMicrophone";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useSettings } from "@/lib/stores/settings";
import { ConversationPanel } from "./ConversationPanel";
import { Header } from "./Header";
import { QuickActions } from "./QuickActions";
import { SettingsDialog } from "./SettingsDialog";
import { StatusPanel } from "./StatusPanel";
import { TASK_INPUT_ID, TasksPanel } from "./TasksPanel";
import { TodayPanel } from "./TodayPanel";
import { deriveAssistantState } from "./types";
import { VoiceCore } from "./VoiceCore";

export function Dashboard() {
  const [settings, updateSettings] = useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const reducedMotion = useReducedMotion(settings.motion);
  const mic = useMicrophone();
  const state = deriveAssistantState(mic.status, mic.muted);
  const micLive = mic.status === "live";

  const focusNewTask = () => {
    const input = document.getElementById(TASK_INPUT_ID);
    input?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "center",
    });
    input?.focus({ preventScroll: true });
  };

  return (
    <div
      data-motion={settings.motion}
      data-reduced-motion={reducedMotion}
      className="mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5"
    >
      <Header state={state} onOpenSettings={() => setSettingsOpen(true)} />

      <main className="dash-grid flex-1">
        <div className="min-w-0 [grid-area:voice]">
          <VoiceCore
            state={state}
            micStatus={mic.status}
            muted={mic.muted}
            analyser={mic.analyser}
            reducedMotion={reducedMotion}
            onStart={mic.start}
            onStop={mic.stop}
            onToggleMute={mic.toggleMute}
          />
        </div>

        <div className="flex min-h-[28rem] min-w-0 flex-col [grid-area:chat]">
          <ConversationPanel />
        </div>

        <div className="min-w-0 [grid-area:tasks]">
          <TasksPanel />
        </div>

        <div className="flex min-w-0 flex-col gap-4 [grid-area:side]">
          <TodayPanel clock24h={settings.clock24h} />
          <QuickActions
            micLive={micLive}
            onNewTask={focusNewTask}
            onMicTest={micLive ? mic.stop : mic.start}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <StatusPanel state={state} />
        </div>
      </main>

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={updateSettings}
      />
    </div>
  );
}
