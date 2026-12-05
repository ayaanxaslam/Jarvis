"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { WakeWordDetector } from "@/lib/wakeword/detector";
import { loadWakeWordDetector } from "@/lib/wakeword/browser";
import {
  RealtimeConnection,
  type RealtimeServerEvent,
} from "@/lib/realtime/client";
import { WAKE_GREETING, type RealtimeVoice } from "@/lib/realtime/voices";

/**
 * off        – microphone off
 * starting   – loading wake-word model / asking for the mic
 * sleeping   – listening on-device for "Hey Jarvis" (nothing sent anywhere)
 * connecting – wake word heard; opening the OpenAI voice session
 * conversing – live speech-to-speech conversation
 * error      – could not start (see `error`)
 */
export type VoicePhase =
  | "off"
  | "starting"
  | "sleeping"
  | "connecting"
  | "conversing"
  | "error";

export interface VoiceMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  order: number;
}

/** Conversation ends (back to wake-word listening) after this much silence. */
export const IDLE_TIMEOUT_MS = 30_000;
/** Hard cap on one conversation, as a cost guard. */
const MAX_CONVERSATION_MS = 15 * 60_000;

function describeStartError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Microphone permission was denied. Allow it in your browser's site settings and try again.";
  if (name === "NotFoundError") return "No microphone was found.";
  if (err instanceof Error && err.message) return err.message;
  return "Could not start the microphone.";
}

export function useVoiceAssistant(opts: {
  voice: RealtimeVoice;
  canConverse: boolean;
}) {
  const [phase, setPhaseState] = useState<VoicePhase>("off");
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [userSpeaking, setUserSpeaking] = useState(false);
  const [assistantSpeaking, setAssistantSpeaking] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [messages, setMessages] = useState<VoiceMessage[]>([]);

  const phaseRef = useRef<VoicePhase>("off");
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const detectorRef = useRef<WakeWordDetector | null>(null);
  const connRef = useRef<RealtimeConnection | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const remoteSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const itemOrderRef = useRef(new Map<string, number>());
  const orderCounterRef = useRef(0);
  const optsRef = useRef(opts);
  const wakeRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    optsRef.current = opts;
  }, [opts]);

  /** Read through a function so TypeScript doesn't narrow across awaits. */
  const currentPhase = (): VoicePhase => phaseRef.current;

  const setPhase = useCallback((p: VoicePhase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const clearTimers = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (maxTimerRef.current) clearTimeout(maxTimerRef.current);
    idleTimerRef.current = null;
    maxTimerRef.current = null;
  }, []);

  // ── Conversation teardown ─────────────────────────────────────────
  const endConversation = useCallback(() => {
    clearTimers();
    const conn = connRef.current;
    connRef.current = null;
    conn?.close(false);
    remoteSrcRef.current?.disconnect();
    remoteSrcRef.current = null;
    if (audioElRef.current) audioElRef.current.srcObject = null;
    setUserSpeaking(false);
    setAssistantSpeaking(false);
    detectorRef.current?.reset();
    if (phaseRef.current === "connecting" || phaseRef.current === "conversing") {
      setPhase(streamRef.current ? "sleeping" : "off");
    }
  }, [clearTimers, setPhase]);

  const armIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(endConversation, IDLE_TIMEOUT_MS);
  }, [endConversation]);

  const pauseIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = null;
  }, []);

  const orderFor = (itemId: unknown) => {
    const id = typeof itemId === "string" ? itemId : "";
    const map = itemOrderRef.current;
    if (!map.has(id)) map.set(id, orderCounterRef.current++);
    return map.get(id)!;
  };

  const addMessage = useCallback(
    (role: VoiceMessage["role"], content: unknown, itemId: unknown) => {
      if (typeof content !== "string" || !content.trim()) return;
      const order = orderFor(itemId);
      const id = `${role}-${typeof itemId === "string" ? itemId : order}`;
      setMessages((prev) =>
        [...prev.filter((m) => m.id !== id), { id, role, content: content.trim(), order }].sort(
          (a, b) => a.order - b.order,
        ),
      );
    },
    [],
  );

  const handleEvent = useCallback(
    (e: RealtimeServerEvent) => {
      switch (e.type) {
        case "conversation.item.added":
        case "conversation.item.created": {
          const item = e.item as { id?: string } | undefined;
          orderFor(item?.id);
          break;
        }
        case "input_audio_buffer.speech_started":
          setUserSpeaking(true);
          pauseIdleTimer();
          break;
        case "input_audio_buffer.speech_stopped":
          setUserSpeaking(false);
          armIdleTimer();
          break;
        case "output_audio_buffer.started":
          setAssistantSpeaking(true);
          pauseIdleTimer();
          break;
        case "output_audio_buffer.stopped":
        case "output_audio_buffer.cleared":
          setAssistantSpeaking(false);
          armIdleTimer();
          break;
        case "conversation.item.input_audio_transcription.completed":
          addMessage("user", e.transcript, e.item_id);
          break;
        case "response.output_audio_transcript.done":
          addMessage("assistant", e.transcript, e.item_id);
          break;
        case "error": {
          const err = e.error as { message?: string; code?: string } | undefined;
          // Cancelling when nothing is playing is harmless; don't surface it.
          if (err?.code?.includes("cancel")) break;
          if (err?.message) setError(err.message);
          break;
        }
      }
    },
    [addMessage, armIdleTimer, pauseIdleTimer],
  );

  // ── Wake: open the OpenAI conversation ────────────────────────────
  const wake = useCallback(async () => {
    if (phaseRef.current !== "sleeping") return;
    if (!optsRef.current.canConverse) {
      setError("Unlock JARVIS before talking to it.");
      return;
    }
    const track = streamRef.current?.getAudioTracks()[0];
    const audioEl = audioElRef.current;
    if (!track || !audioEl) return;

    setError(null);
    setPhase("connecting");
    try {
      const conn = await RealtimeConnection.connect({
        micTrack: track,
        voice: optsRef.current.voice,
        audioEl,
        greeting: WAKE_GREETING,
        onEvent: handleEvent,
        onRemoteStream: (stream) => {
          const ctx = ctxRef.current;
          const an = analyserRef.current;
          if (!ctx || !an) return;
          remoteSrcRef.current?.disconnect();
          remoteSrcRef.current = ctx.createMediaStreamSource(stream);
          remoteSrcRef.current.connect(an); // JARVIS's voice drives the visualiser too
        },
        onClose: endConversation,
      });
      // The user may have pressed Stop while we were connecting.
      if (currentPhase() !== "connecting") {
        conn.close(false);
        return;
      }
      connRef.current = conn;
      setPhase("conversing");
      armIdleTimer();
      maxTimerRef.current = setTimeout(endConversation, MAX_CONVERSATION_MS);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the conversation.");
      if (currentPhase() === "connecting") setPhase("sleeping");
      detectorRef.current?.reset();
    }
  }, [armIdleTimer, endConversation, handleEvent, setPhase]);

  useEffect(() => {
    wakeRef.current = wake;
  }, [wake]);

  // ── Microphone + wake-word listening ──────────────────────────────
  const releaseAudio = useCallback(() => {
    workletRef.current?.port.close();
    workletRef.current?.disconnect();
    workletRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    analyserRef.current = null;
    setAnalyser(null);
    setMuted(false);
  }, []);

  const disable = useCallback(() => {
    endConversation();
    releaseAudio();
    setUserSpeaking(false);
    setPhase("off");
  }, [endConversation, releaseAudio, setPhase]);

  const enable = useCallback(async (): Promise<boolean> => {
    if (phaseRef.current !== "off" && phaseRef.current !== "error") {
      return phaseRef.current !== "starting";
    }
    setError(null);
    setPhase("starting");
    try {
      // Created during the click so autoplay is allowed later.
      audioElRef.current ??= Object.assign(new Audio(), { autoplay: true });

      const detector = await loadWakeWordDetector();
      detectorRef.current = detector;
      detector.reset();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      if (currentPhase() !== "starting") {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      streamRef.current = stream;

      const ctx = new AudioContext();
      ctxRef.current = ctx;
      await ctx.resume();
      await ctx.audioWorklet.addModule("/worklets/pcm-capture.js");

      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      an.smoothingTimeConstant = 0.75;
      src.connect(an);
      analyserRef.current = an;

      const worklet = new AudioWorkletNode(ctx, "pcm-capture");
      const sink = ctx.createGain();
      sink.gain.value = 0; // keep the worklet running without playing the mic
      src.connect(worklet);
      worklet.connect(sink).connect(ctx.destination);
      worklet.port.onmessage = (e: MessageEvent<Float32Array>) => {
        if (phaseRef.current !== "sleeping") return;
        detector
          .process(e.data)
          .then((r) => {
            if (r.detected && phaseRef.current === "sleeping") void wakeRef.current();
          })
          .catch(() => {});
      };
      workletRef.current = worklet;

      stream.getAudioTracks()[0]?.addEventListener("ended", () => {
        setError("The microphone was disconnected.");
        disable();
      });

      setAnalyser(an);
      setPhase("sleeping");
      return true;
    } catch (err) {
      releaseAudio();
      setError(describeStartError(err));
      setPhase("error");
      return false;
    }
  }, [disable, releaseAudio, setPhase]);

  /** Start a conversation without saying the wake word. */
  const talkNow = useCallback(async () => {
    if (phaseRef.current === "off" || phaseRef.current === "error") {
      const ok = await enable();
      if (!ok) return;
    }
    await wake();
  }, [enable, wake]);

  const interrupt = useCallback(() => {
    connRef.current?.interrupt();
    setAssistantSpeaking(false);
  }, []);

  const toggleMute = useCallback(() => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  }, []);

  const clearMessages = useCallback(() => setMessages([]), []);

  // Locking the app ends any conversation.
  useEffect(() => {
    if (!opts.canConverse && connRef.current) endConversation();
  }, [opts.canConverse, endConversation]);

  // Tear everything down on unmount.
  useEffect(() => () => disable(), [disable]);

  return {
    phase,
    error,
    muted,
    userSpeaking,
    assistantSpeaking,
    analyser,
    messages,
    enable,
    disable,
    talkNow,
    endConversation,
    interrupt,
    toggleMute,
    clearMessages,
  };
}
