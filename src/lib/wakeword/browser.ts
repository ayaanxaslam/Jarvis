"use client";

import { WakeWordDetector } from "./detector";

let cached: Promise<WakeWordDetector> | null = null;

async function fetchModel(file: string): Promise<ArrayBuffer> {
  const res = await fetch(`/wakeword/${file}`);
  if (!res.ok) throw new Error(`Could not load wake-word model ${file} (${res.status})`);
  return res.arrayBuffer();
}

/**
 * Loads ONNX Runtime and the three openWakeWord models (~3.7 MB, cached by
 * the browser) and returns a ready detector. Only ever runs in the browser.
 */
export function loadWakeWordDetector(): Promise<WakeWordDetector> {
  cached ??= (async () => {
    const ort = await import("onnxruntime-web/wasm"); // CPU-only build
    ort.env.wasm.wasmPaths = "/ort/";
    // Single thread: avoids needing cross-origin isolation headers.
    ort.env.wasm.numThreads = 1;
    const [melspectrogram, embedding, wakeword] = await Promise.all([
      fetchModel("melspectrogram.onnx"),
      fetchModel("embedding_model.onnx"),
      fetchModel("hey_jarvis_v0.1.onnx"),
    ]);
    return WakeWordDetector.create(ort, { melspectrogram, embedding, wakeword });
  })().catch((err) => {
    cached = null; // allow retry
    throw err;
  });
  return cached;
}
