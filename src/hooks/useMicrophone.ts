"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type MicStatus =
  | "idle"
  | "requesting"
  | "live"
  | "denied"
  | "unsupported"
  | "error";

/**
 * Local microphone capture for level metering.
 *
 * Audio is routed only into a Web Audio AnalyserNode — it is not recorded,
 * stored or sent anywhere. Stage 3 reuses this stream for the Realtime
 * WebRTC connection.
 */
export function useMicrophone() {
  const [status, setStatus] = useState<MicStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  // Incremented on every start/stop so a slow permission prompt that resolves
  // after the user pressed Stop does not resurrect the stream.
  const sessionRef = useRef(0);

  const release = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  }, []);

  const stop = useCallback(() => {
    sessionRef.current += 1;
    release();
    setAnalyser(null);
    setMuted(false);
    setStatus("idle");
  }, [release]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      return;
    }
    const session = ++sessionRef.current;
    release();
    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (session !== sessionRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const ctx = new AudioContext();
      const node = ctx.createAnalyser();
      node.fftSize = 256;
      node.smoothingTimeConstant = 0.75;
      ctx.createMediaStreamSource(stream).connect(node);

      // If the device is unplugged or permission revoked, end cleanly.
      stream.getAudioTracks()[0]?.addEventListener("ended", () => {
        if (session === sessionRef.current) stop();
      });

      streamRef.current = stream;
      ctxRef.current = ctx;
      setAnalyser(node);
      setMuted(false);
      setStatus("live");
    } catch (err) {
      if (session !== sessionRef.current) return;
      const name = err instanceof DOMException ? err.name : "";
      setStatus(
        name === "NotAllowedError" || name === "SecurityError"
          ? "denied"
          : "error",
      );
    }
  }, [release, stop]);

  const toggleMute = useCallback(() => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  }, []);

  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      release();
    };
  }, [release]);

  return { status, muted, analyser, start, stop, toggleMute };
}
