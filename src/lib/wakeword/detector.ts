/**
 * On-device "Hey Jarvis" wake-word detector.
 *
 * A JavaScript port of openWakeWord's streaming pipeline
 * (https://github.com/dscripka/openWakeWord, code Apache-2.0; the pretrained
 * models are CC BY-NC-SA 4.0 — personal, non-commercial use):
 *
 *   16 kHz int16 audio ─▶ melspectrogram.onnx ─▶ (x/10 + 2)
 *     ─▶ embedding_model.onnx over 76-frame windows ─▶ 96-dim features
 *     ─▶ hey_jarvis model over the last 16 features ─▶ score 0..1
 *
 * Audio never leaves the device. This module has no DOM dependencies so it
 * can be tested in Node with the same ONNX runtime.
 */

import type * as OrtTypes from "onnxruntime-web";

type Ort = typeof OrtTypes;
type Session = OrtTypes.InferenceSession;

export const SAMPLE_RATE = 16000;
/** Samples per prediction step (80 ms). */
export const CHUNK = 1280;
const CONTEXT = 160 * 3; // extra samples the melspectrogram needs
const MEL_BINS = 32;
const MEL_WINDOW = 76; // mel frames per embedding window
const FEATURE_FRAMES = 16; // embeddings per wake-word prediction
const EMBED_DIM = 96;
const WARMUP_PREDICTIONS = 5;

export interface WakeWordModels {
  melspectrogram: ArrayBuffer | Uint8Array;
  embedding: ArrayBuffer | Uint8Array;
  wakeword: ArrayBuffer | Uint8Array;
}

export interface DetectorOptions {
  threshold?: number;
  /**
   * Consecutive frames (80 ms each) that must score >= threshold before the
   * wake word counts. Real "Hey Jarvis" holds for 5-8 frames; near-misses
   * such as "Hey Travis" spike for a single frame.
   */
  patience?: number;
  /** Ignore further detections for this long after one fires. */
  cooldownMs?: number;
}

function toBytes(b: ArrayBuffer | Uint8Array): Uint8Array {
  return b instanceof Uint8Array ? b : new Uint8Array(b);
}

export class WakeWordDetector {
  private readonly ort: Ort;
  private readonly mel: Session;
  private readonly emb: Session;
  private readonly ww: Session;
  private readonly wwInput: string;
  private readonly wwOutput: string;
  readonly threshold: number;
  private readonly patience: number;
  private readonly cooldownMs: number;
  private streak = 0;

  /** Last CONTEXT samples of the previous chunk. */
  private tail = new Float32Array(CONTEXT);
  private tailFilled = 0;
  /** Rolling mel frames (each 32 values); only the last 76 are needed. */
  private melFrames: Float32Array[] = [];
  /** Rolling embeddings; only the last 16 are needed. */
  private features: Float32Array[] = [];
  private predictions = 0;
  private lastFire = -Infinity;
  private busy = false;

  private constructor(
    ort: Ort,
    mel: Session,
    emb: Session,
    ww: Session,
    opts: DetectorOptions,
  ) {
    this.ort = ort;
    this.mel = mel;
    this.emb = emb;
    this.ww = ww;
    this.wwInput = ww.inputNames[0];
    this.wwOutput = ww.outputNames[0];
    this.threshold = opts.threshold ?? 0.5;
    this.patience = opts.patience ?? 3;
    this.cooldownMs = opts.cooldownMs ?? 2000;
    // openWakeWord starts the mel buffer as 76 frames of ones.
    for (let i = 0; i < MEL_WINDOW; i++) this.melFrames.push(new Float32Array(MEL_BINS).fill(1));
  }

  static async create(
    ort: Ort,
    models: WakeWordModels,
    opts: DetectorOptions = {},
  ): Promise<WakeWordDetector> {
    const sessionOpts: OrtTypes.InferenceSession.SessionOptions = {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    };
    const [mel, emb, ww] = await Promise.all([
      ort.InferenceSession.create(toBytes(models.melspectrogram), sessionOpts),
      ort.InferenceSession.create(toBytes(models.embedding), sessionOpts),
      ort.InferenceSession.create(toBytes(models.wakeword), sessionOpts),
    ]);
    const det = new WakeWordDetector(ort, mel, emb, ww, opts);
    await det.seed();
    return det;
  }

  /**
   * openWakeWord seeds its feature buffer with embeddings of ~4 s of low-level
   * random noise so the first predictions have realistic context.
   */
  private async seed(): Promise<void> {
    const chunk = new Float32Array(CHUNK);
    for (let n = 0; n < 50; n++) {
      for (let i = 0; i < CHUNK; i++) chunk[i] = Math.round(Math.random() * 2000 - 1000);
      await this.computeFeatures(chunk);
    }
  }

  /** Clears transient state, e.g. after a conversation ends. */
  reset(): void {
    this.predictions = 0;
    this.streak = 0;
    this.lastFire = -Infinity;
  }

  private async computeFeatures(chunk: Float32Array): Promise<void> {
    // 1. Melspectrogram over [context + new chunk].
    const input = new Float32Array(this.tailFilled + CHUNK);
    input.set(this.tail.subarray(CONTEXT - this.tailFilled), 0);
    input.set(chunk, this.tailFilled);
    this.tail = chunk.slice(CHUNK - CONTEXT);
    this.tailFilled = CONTEXT;

    const melOut = await this.mel.run({
      input: new this.ort.Tensor("float32", input, [1, input.length]),
    });
    const spec = melOut[this.mel.outputNames[0]].data as Float32Array;
    const frames = spec.length / MEL_BINS;
    for (let f = 0; f < frames; f++) {
      const frame = new Float32Array(MEL_BINS);
      for (let b = 0; b < MEL_BINS; b++) frame[b] = spec[f * MEL_BINS + b] / 10 + 2;
      this.melFrames.push(frame);
    }
    if (this.melFrames.length > MEL_WINDOW) {
      this.melFrames.splice(0, this.melFrames.length - MEL_WINDOW);
    }

    // 2. One embedding from the latest 76 mel frames.
    const window = new Float32Array(MEL_WINDOW * MEL_BINS);
    for (let f = 0; f < MEL_WINDOW; f++) window.set(this.melFrames[f], f * MEL_BINS);
    const embOut = await this.emb.run({
      input_1: new this.ort.Tensor("float32", window, [1, MEL_WINDOW, MEL_BINS, 1]),
    });
    const embedding = (embOut[this.emb.outputNames[0]].data as Float32Array).slice(0, EMBED_DIM);
    this.features.push(embedding);
    if (this.features.length > FEATURE_FRAMES) {
      this.features.splice(0, this.features.length - FEATURE_FRAMES);
    }
  }

  /**
   * Feed exactly CHUNK samples of 16 kHz audio in int16 range (-32768..32767,
   * NOT normalised). Returns the wake-word score for this step.
   * If a previous call is still running, the chunk is dropped (returns -1).
   */
  async process(chunk: Float32Array, nowMs: number = Date.now()): Promise<{
    score: number;
    detected: boolean;
  }> {
    if (chunk.length !== CHUNK) throw new Error(`Expected ${CHUNK} samples`);
    if (this.busy) return { score: -1, detected: false };
    this.busy = true;
    try {
      await this.computeFeatures(chunk);

      const feats = new Float32Array(FEATURE_FRAMES * EMBED_DIM);
      for (let i = 0; i < FEATURE_FRAMES; i++) feats.set(this.features[i], i * EMBED_DIM);
      const out = await this.ww.run({
        [this.wwInput]: new this.ort.Tensor("float32", feats, [1, FEATURE_FRAMES, EMBED_DIM]),
      });
      let score = (out[this.wwOutput].data as Float32Array)[0];

      this.predictions++;
      if (this.predictions <= WARMUP_PREDICTIONS) score = 0;

      this.streak = score >= this.threshold ? this.streak + 1 : 0;
      const detected =
        this.streak === this.patience && nowMs - this.lastFire >= this.cooldownMs;
      if (detected) this.lastFire = nowMs;
      return { score, detected };
    } finally {
      this.busy = false;
    }
  }
}
