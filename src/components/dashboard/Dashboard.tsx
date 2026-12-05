"use client";

import { useState } from "react";
import { useOwnerSession } from "@/hooks/useOwnerSession";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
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
  const owner = useOwnerSession();
  const unlocked = owner.status === "unlocked";
  const voice = useVoiceAssistant({ voice: settings.voice, canConverse: unlocked });
  const state = deriveAssistantState(voice);

  const focusNewTask = () => {
    const input = document.getElementById(TASK_INPUT_ID);
    input?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "center",
    });
    input?.focus({ preventScroll: true });
  };

  const lock = async () => {
    voice.disable();
    await owner.lock();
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
            phase={voice.phase}
            error={voice.error}
            muted={voice.muted}
            assistantSpeaking={voice.assistantSpeaking}
            analyser={voice.analyser}
            reducedMotion={reducedMotion}
            owner={owner.status}
            onUnlock={owner.unlock}
            onEnable={() => void voice.enable()}
            onDisable={voice.disable}
            onTalkNow={() => void voice.talkNow()}
            onEndConversation={voice.endConversation}
            onInterrupt={voice.interrupt}
            onToggleMute={voice.toggleMute}
          />
        </div>

        <div className="flex min-h-[28rem] min-w-0 flex-col [grid-area:chat]">
          <ConversationPanel messages={voice.messages} onClear={voice.clearMessages} />
        </div>

        <div className="min-w-0 [grid-area:tasks]">
          <TasksPanel />
        </div>

        <div className="flex min-w-0 flex-col gap-4 [grid-area:side]">
          <TodayPanel clock24h={settings.clock24h} />
          <QuickActions
            canTalk={unlocked && voice.phase !== "connecting" && voice.phase !== "conversing"}
            onTalk={() => void voice.talkNow()}
            onNewTask={focusNewTask}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <StatusPanel state={state} owner={owner.status} />
        </div>
      </main>

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={updateSettings}
        unlocked={unlocked}
        onLock={lock}
      />
    </div>
  );
}
