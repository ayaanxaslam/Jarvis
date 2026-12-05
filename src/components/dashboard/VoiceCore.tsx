"use client";

import { useState } from "react";
import { Mic, MicOff, Square } from "lucide-react";
import type { MicStatus } from "@/hooks/useMicrophone";
import { StageBadge } from "@/components/ui/StageBadge";
import { CAPABILITIES } from "@/lib/config/roadmap";
import { Visualizer, type VisualizerMode } from "./Visualizer";
import { MIC_ERROR_TEXT, STATE_LABEL, type AssistantState } from "./types";

interface VoiceCoreProps {
  state: AssistantState;
  micStatus: MicStatus;
  muted: boolean;
  analyser: AnalyserNode | null;
  reducedMotion: boolean;
  onStart: () => void;
  onStop: () => void;
  onToggleMute: () => void;
}

export function VoiceCore({
  state,
  micStatus,
  muted,
  analyser,
  reducedMotion,
  onStart,
  onStop,
  onToggleMute,
}: VoiceCoreProps) {
  const [speaking, setSpeaking] = useState(false);
  const live = micStatus === "live";
  const mode: VisualizerMode = !live ? "idle" : muted ? "muted" : "listening";
  const errorText = MIC_ERROR_TEXT[micStatus];

  return (
    <section
      aria-label="Voice interface"
      className="glass hud-corners relative flex flex-col items-center overflow-hidden px-4 pb-5 pt-4"
    >
      <div className="relative aspect-square w-full max-w-[min(100%,460px)]">
        <Visualizer
          analyser={analyser}
          mode={mode}
          reducedMotion={reducedMotion}
          onActivityChange={setSpeaking}
        />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="font-display text-xl font-bold tracking-[0.4em] text-cyan-50 drop-shadow-[0_0_12px_rgba(34,211,238,0.8)] sm:text-2xl">
              JARVIS
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] text-cyan-300/80">
              {STATE_LABEL[state]}
            </p>
          </div>
        </div>
      </div>

      {/* Voice activity indicator (local energy detection) */}
      <div
        className="mb-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest"
        aria-live="polite"
      >
        <span
          className={`h-1.5 w-1.5 rounded-full transition-colors ${
            live && speaking ? "bg-emerald-400" : "bg-slate-600"
          }`}
          aria-hidden
        />
        <span className={live && speaking ? "text-emerald-300" : "text-slate-500"}>
          {!live
            ? "Mic off"
            : muted
              ? "Muted"
              : speaking
                ? "Voice detected"
                : "Listening for voice"}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {!live ? (
          <button
            type="button"
            onClick={onStart}
            disabled={micStatus === "requesting"}
            className="btn btn-primary min-w-36"
          >
            <Mic className="h-4 w-4" aria-hidden />
            {micStatus === "requesting" ? "Requesting…" : "Start mic test"}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onToggleMute}
              className="btn min-w-28"
              aria-pressed={muted}
            >
              {muted ? (
                <MicOff className="h-4 w-4" aria-hidden />
              ) : (
                <Mic className="h-4 w-4" aria-hidden />
              )}
              {muted ? "Unmute" : "Mute"}
            </button>
            <button type="button" onClick={onStop} className="btn btn-danger min-w-28">
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden />
              Stop
            </button>
          </>
        )}
        <button
          type="button"
          disabled
          className="btn"
          title="Voice conversation is not implemented yet"
        >
          Talk to JARVIS
          <StageBadge stage={CAPABILITIES.voice.stage} />
        </button>
      </div>

      <p
        className={`mt-3 max-w-sm text-center text-xs leading-relaxed ${
          errorText ? "text-red-300" : "text-slate-400"
        }`}
        role={errorText ? "alert" : undefined}
      >
        {errorText ?? (
          <>
            Mic test runs entirely in your browser — audio is not recorded or
            sent anywhere. Spoken conversation arrives in Stage 3.
          </>
        )}
      </p>
    </section>
  );
}
