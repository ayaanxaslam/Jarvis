"use client";

import { useState } from "react";
import { Hand, Mic, MicOff, MessageCircle, Moon, Power } from "lucide-react";
import type { VoicePhase } from "@/hooks/useVoiceAssistant";
import { IDLE_TIMEOUT_MS } from "@/hooks/useVoiceAssistant";
import type { OwnerStatus } from "@/hooks/useOwnerSession";
import { Visualizer, type VisualizerMode } from "./Visualizer";
import { UnlockForm } from "./UnlockForm";
import { STATE_LABEL, type AssistantState } from "./types";

interface VoiceCoreProps {
  state: AssistantState;
  phase: VoicePhase;
  error: string | null;
  muted: boolean;
  assistantSpeaking: boolean;
  analyser: AnalyserNode | null;
  reducedMotion: boolean;
  owner: OwnerStatus;
  onUnlock: (password: string) => Promise<string | null>;
  onEnable: () => void;
  onDisable: () => void;
  onTalkNow: () => void;
  onEndConversation: () => void;
  onInterrupt: () => void;
  onToggleMute: () => void;
}

export function VoiceCore(p: VoiceCoreProps) {
  const [localVoice, setLocalVoice] = useState(false);
  const micOn = p.phase === "sleeping" || p.phase === "connecting" || p.phase === "conversing";
  const mode: VisualizerMode = !micOn ? "idle" : p.muted ? "muted" : "listening";
  const unlocked = p.owner === "unlocked";

  let hint: string;
  if (p.phase === "sleeping") {
    hint = "Listening on this device only for “Hey Jarvis”. Nothing is sent until you say it.";
  } else if (p.phase === "conversing") {
    hint = `Talk naturally — interrupt any time. JARVIS goes back to sleep after ${IDLE_TIMEOUT_MS / 1000} s of silence.`;
  } else if (p.phase === "connecting") {
    hint = "Connecting to OpenAI…";
  } else {
    hint = "Turn JARVIS on, then say “Hey Jarvis”.";
  }

  return (
    <section
      aria-label="Voice interface"
      className="glass hud-corners relative flex flex-col items-center overflow-hidden px-4 pb-5 pt-4"
    >
      <div className="relative aspect-square w-full max-w-[min(100%,460px)]">
        <Visualizer
          analyser={p.analyser}
          mode={mode}
          reducedMotion={p.reducedMotion}
          onActivityChange={setLocalVoice}
        />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="font-display text-xl font-bold tracking-[0.4em] text-cyan-50 drop-shadow-[0_0_12px_rgba(34,211,238,0.8)] sm:text-2xl">
              JARVIS
            </p>
            <p
              className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] text-cyan-300/80"
              aria-live="polite"
            >
              {STATE_LABEL[p.state]}
            </p>
          </div>
        </div>
      </div>

      {/* Local voice-activity indicator */}
      <div className="mb-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest">
        <span
          className={`h-1.5 w-1.5 rounded-full transition-colors ${
            micOn && localVoice && !p.muted ? "bg-emerald-400" : "bg-slate-600"
          }`}
          aria-hidden
        />
        <span className={micOn && localVoice && !p.muted ? "text-emerald-300" : "text-slate-500"}>
          {!micOn ? "Mic off" : p.muted ? "Muted" : localVoice ? "Voice detected" : "Mic on"}
        </span>
      </div>

      {!unlocked ? (
        <UnlockForm status={p.owner} onUnlock={p.onUnlock} />
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {!micOn ? (
            <button
              type="button"
              onClick={p.onEnable}
              disabled={p.phase === "starting"}
              className="btn btn-primary min-w-40"
            >
              <Power className="h-4 w-4" aria-hidden />
              {p.phase === "starting" ? "Starting…" : "Activate JARVIS"}
            </button>
          ) : (
            <>
              {p.phase === "sleeping" && (
                <button type="button" onClick={p.onTalkNow} className="btn btn-primary">
                  <MessageCircle className="h-4 w-4" aria-hidden />
                  Talk now
                </button>
              )}
              {p.phase === "conversing" && (
                <>
                  <button
                    type="button"
                    onClick={p.onInterrupt}
                    disabled={!p.assistantSpeaking}
                    className="btn"
                    title="Stop JARVIS mid-sentence"
                  >
                    <Hand className="h-4 w-4" aria-hidden />
                    Interrupt
                  </button>
                  <button type="button" onClick={p.onEndConversation} className="btn">
                    <Moon className="h-4 w-4" aria-hidden />
                    End chat
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={p.onToggleMute}
                className="btn min-w-24"
                aria-pressed={p.muted}
              >
                {p.muted ? <MicOff className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
                {p.muted ? "Unmute" : "Mute"}
              </button>
              <button type="button" onClick={p.onDisable} className="btn btn-danger min-w-24">
                <Power className="h-4 w-4" aria-hidden />
                Stop
              </button>
            </>
          )}
        </div>
      )}

      <p
        className={`mt-3 max-w-sm text-center text-xs leading-relaxed ${
          p.error ? "text-red-300" : "text-slate-400"
        }`}
        role={p.error ? "alert" : undefined}
      >
        {p.error ?? (unlocked ? hint : "Unlock with your passphrase to use voice.")}
      </p>
    </section>
  );
}
