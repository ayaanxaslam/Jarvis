/**
 * AudioWorklet: converts microphone audio (at the context's native rate,
 * usually 48 kHz) into 16 kHz chunks of 1280 samples in int16 range, which is
 * what the openWakeWord models expect. Runs on the audio thread; chunks are
 * transferred (not copied) to the main thread.
 */
const TARGET_RATE = 16000;
const CHUNK = 1280;

class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    // sampleRate is a global inside AudioWorkletGlobalScope.
    this.ratio = sampleRate / TARGET_RATE;
    this.buf = new Float32Array(CHUNK);
    this.n = 0;
    this.acc = 0;
    this.count = 0;
    this.pos = 0;
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      // Box-filter decimation: average the input samples that fall into each
      // output sample. Crude low-pass that limits aliasing.
      this.acc += ch[i];
      this.count++;
      this.pos += 1;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        const v = Math.max(-1, Math.min(1, this.acc / this.count));
        this.acc = 0;
        this.count = 0;
        this.buf[this.n++] = Math.round(v * 32767);
        if (this.n === CHUNK) {
          this.port.postMessage(this.buf, [this.buf.buffer]);
          this.buf = new Float32Array(CHUNK);
          this.n = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor("pcm-capture", PcmCapture);
