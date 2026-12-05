"use client";

import { useEffect, useRef } from "react";

export type VisualizerMode = "idle" | "listening" | "muted";

interface VisualizerProps {
  /** Live audio source. When null, an idle "breathing" animation is drawn. */
  analyser: AnalyserNode | null;
  mode: VisualizerMode;
  reducedMotion: boolean;
  /** Fires only when voice activity starts/stops (not every frame). */
  onActivityChange?: (active: boolean) => void;
}

const BARS = 96;
const ACTIVITY_THRESHOLD = 0.12;

const PALETTE = {
  active: { core: "34, 211, 238", glow: "14, 165, 255", deep: "3, 105, 161" },
  muted: { core: "148, 163, 184", glow: "100, 116, 139", deep: "51, 65, 85" },
};

/**
 * Canvas-based circular waveform. Draws at device pixel ratio and reads audio
 * levels straight from the AnalyserNode inside requestAnimationFrame, so React
 * never re-renders per frame.
 */
export function Visualizer({
  analyser,
  mode,
  reducedMotion,
  onActivityChange,
}: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onActivityRef = useRef(onActivityChange);

  useEffect(() => {
    onActivityRef.current = onActivityChange;
  }, [onActivityChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const freq = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    const levels = new Float32Array(BARS);
    let smoothLevel = 0;
    let active = false;
    let raf = 0;
    const t0 = performance.now();
    const colors = mode === "muted" ? PALETTE.muted : PALETTE.active;

    const sampleLevels = (t: number) => {
      if (analyser && freq && mode !== "muted") {
        analyser.getByteFrequencyData(freq);
        // Voice energy sits mostly in the lower bins; use the first ~70%.
        const usable = Math.floor(freq.length * 0.7);
        for (let i = 0; i < BARS / 2; i++) {
          const idx = Math.floor((i / (BARS / 2)) * usable);
          const v = freq[idx] / 255;
          const target = Math.pow(v, 1.4);
          levels[i] += (target - levels[i]) * 0.35;
          levels[BARS - 1 - i] = levels[i]; // mirror for symmetry
        }
      } else {
        // Idle: slow, low-amplitude breathing so the interface feels alive.
        const breathe = reducedMotion ? 0 : t;
        for (let i = 0; i < BARS; i++) {
          const target =
            0.05 +
            0.035 * Math.sin(breathe * 1.3 + i * 0.35) +
            0.025 * Math.sin(breathe * 0.7 - i * 0.18);
          levels[i] += (target - levels[i]) * 0.08;
        }
      }
      let sum = 0;
      for (let i = 0; i < BARS; i++) sum += levels[i];
      smoothLevel += (sum / BARS - smoothLevel) * 0.2;

      const nowActive = !!analyser && mode === "listening" && smoothLevel > ACTIVITY_THRESHOLD;
      if (nowActive !== active) {
        active = nowActive;
        onActivityRef.current?.(active);
      }
    };

    const draw = (now: number) => {
      const t = (now - t0) / 1000;
      const spin = reducedMotion ? 0 : t;
      sampleLevels(t);

      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const R = Math.min(width, height) * 0.25;
      const pulse = 1 + smoothLevel * 0.35;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Ambient glow
      const glow = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 2.1);
      glow.addColorStop(0, `rgba(${colors.glow}, ${0.18 + smoothLevel * 0.4})`);
      glow.addColorStop(0.5, `rgba(${colors.deep}, 0.06)`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Outer dashed ring
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${colors.core}, 0.18)`;
      ctx.setLineDash([2, 10]);
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.78, spin * 0.05, spin * 0.05 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Segmented HUD arcs (counter-rotating)
      const arcs: Array<[number, number, number, number]> = [
        // radius factor, start, length, speed
        [1.62, 0.2, 1.1, -0.12],
        [1.62, 2.4, 0.6, -0.12],
        [1.62, 3.8, 1.6, -0.12],
        [1.5, 1.0, 0.9, 0.18],
        [1.5, 4.4, 1.3, 0.18],
      ];
      ctx.lineWidth = 2;
      for (const [rf, start, len, speed] of arcs) {
        ctx.strokeStyle = `rgba(${colors.core}, 0.35)`;
        ctx.beginPath();
        const a = start + spin * speed;
        ctx.arc(cx, cy, R * rf, a, a + len);
        ctx.stroke();
      }

      // Tick ring
      ctx.strokeStyle = `rgba(${colors.core}, 0.22)`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2 - spin * 0.03;
        const long = i % 10 === 0;
        const r1 = R * 1.38;
        const r2 = R * (long ? 1.31 : 1.35);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }

      // Radial frequency bars
      ctx.lineCap = "round";
      for (let i = 0; i < BARS; i++) {
        const a = (i / BARS) * Math.PI * 2 - Math.PI / 2;
        const len = R * (0.06 + levels[i] * 0.75);
        const r1 = R * 1.04;
        const r2 = r1 + len;
        const x1 = cx + Math.cos(a) * r1;
        const y1 = cy + Math.sin(a) * r1;
        const x2 = cx + Math.cos(a) * r2;
        const y2 = cy + Math.sin(a) * r2;
        ctx.strokeStyle = `rgba(${colors.glow}, 0.25)`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${colors.core}, ${0.55 + levels[i] * 0.45})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Inner waveform ring
      ctx.beginPath();
      for (let i = 0; i <= BARS; i++) {
        const idx = i % BARS;
        const a = (idx / BARS) * Math.PI * 2 - Math.PI / 2;
        const r = R * (0.82 + levels[idx] * 0.12 * Math.sin(i * 0.9 + spin * 4));
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${colors.core}, 0.6)`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Core
      const coreR = R * 0.58 * pulse;
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
      core.addColorStop(0, `rgba(${colors.core}, 0.55)`);
      core.addColorStop(0.45, `rgba(${colors.glow}, 0.22)`);
      core.addColorStop(1, `rgba(${colors.deep}, 0)`);
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(${colors.core}, 0.5)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      if (active) onActivityRef.current?.(false);
    };
  }, [analyser, mode, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
