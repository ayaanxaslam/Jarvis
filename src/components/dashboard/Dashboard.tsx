"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useConversations } from "@/hooks/useConversations";
import { useMemories } from "@/hooks/useMemories";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { useSettings } from "@/lib/stores/settings";
import { ConversationPanel } from "./ConversationPanel";
import { Header } from "./Header";
import { LoginScreen } from "./LoginScreen";
import { MEMORY_PANEL_ID, MemoryPanel } from "./MemoryPanel";
import { QuickActions } from "./QuickActions";
import { SettingsDialog } from "./SettingsDialog";
import { StatusPanel } from "./StatusPanel";
import { TASK_INPUT_ID, TasksPanel } from "./TasksPanel";
import { TodayPanel } from "./TodayPanel";
import { deriveAssistantState } from "./types";
import { VoiceCore } from "./VoiceCore";

export function Dashboard() {
  const auth = useAuth();
  if (auth.status !== "signedIn") {
    return <LoginScreen status={auth.status} onSignIn={auth.signIn} />;
  }
  // Data hooks only mount once signed in, so nothing is fetched while signed out.
  return <SignedInDashboard email={auth.email} onSignOut={auth.signOut} />;
}

function SignedInDashboard({
  email,
  onSignOut,
}: {
  email: string | null;
  onSignOut: () => Promise<void>;
}) {
  const [settings, updateSettings] = useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const reducedMotion = useReducedMotion(settings.motion);
  const memories = useMemories();
  const history = useConversations();
  const voice = useVoiceAssistant({
    voice: settings.voice,
    canConverse: true,
    onMemoryProposed: () => void memories.reload(),
    onConversationSaved: () => void history.reload(),
  });
  const state = deriveAssistantState(voice);

  const scrollTo = (id: string, focus = false) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    if (focus) el?.focus({ preventScroll: true });
  };

  const signOut = async () => {
    voice.disable();
    await onSignOut();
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
            notice={voice.notice}
            muted={voice.muted}
            assistantSpeaking={voice.assistantSpeaking}
            analyser={voice.analyser}
            reducedMotion={reducedMotion}
            onEnable={() => void voice.enable()}
            onDisable={voice.disable}
            onTalkNow={() => void voice.talkNow()}
            onEndConversation={voice.endConversation}
            onInterrupt={voice.interrupt}
            onToggleMute={voice.toggleMute}
          />
        </div>

        <div className="flex min-h-[28rem] min-w-0 flex-col [grid-area:chat]">
          <ConversationPanel
            messages={voice.messages}
            onClear={voice.clearMessages}
            history={history}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-4 [grid-area:tasks]">
          <TasksPanel />
          <MemoryPanel m={memories} />
        </div>

        <div className="flex min-w-0 flex-col gap-4 [grid-area:side]">
          <TodayPanel clock24h={settings.clock24h} />
          <QuickActions
            canTalk={voice.phase !== "connecting" && voice.phase !== "conversing"}
            onTalk={() => void voice.talkNow()}
            onNewTask={() => scrollTo(TASK_INPUT_ID, true)}
            onMemories={() => scrollTo(MEMORY_PANEL_ID)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <StatusPanel state={state} email={email} />
        </div>
      </main>

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={updateSettings}
        email={email}
        onSignOut={signOut}
      />
    </div>
  );
}
