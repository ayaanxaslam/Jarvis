"use client";

/**
 * Browser side of an OpenAI Realtime voice conversation over WebRTC.
 *
 * 1. Ask our server for a short-lived client secret (/api/realtime/session).
 * 2. Open a peer connection: our mic track goes up, JARVIS's voice comes back.
 * 3. Exchange JSON events with the model over the "oai-events" data channel.
 *
 * The real OpenAI API key is never in the browser.
 */

export interface RealtimeServerEvent {
  type: string;
  [key: string]: unknown;
}

export interface ConnectOptions {
  micTrack: MediaStreamTrack;
  voice: string;
  /** The saved conversation this session belongs to (excluded from "recent context"). */
  conversationId?: string | null;
  audioEl: HTMLAudioElement;
  /** Exact words JARVIS says as soon as the connection opens. */
  greeting?: string;
  onEvent: (event: RealtimeServerEvent) => void;
  onRemoteStream: (stream: MediaStream) => void;
  onClose: () => void;
}

const CONNECT_TIMEOUT_MS = 15_000;

async function fetchClientSecret(voice: string, conversationId?: string | null): Promise<string> {
  const res = await fetch("/api/realtime/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ voice, conversationId }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    value?: string;
    error?: string;
  };
  if (!res.ok || !data.value) {
    throw new Error(data.error ?? `Voice session failed (${res.status})`);
  }
  return data.value;
}

export class RealtimeConnection {
  private closed = false;

  private constructor(
    private readonly pc: RTCPeerConnection,
    private readonly dc: RTCDataChannel,
    private readonly onClose: () => void,
  ) {}

  static async connect(opts: ConnectOptions): Promise<RealtimeConnection> {
    const secret = await fetchClientSecret(opts.voice, opts.conversationId);

    const pc = new RTCPeerConnection();
    pc.ontrack = (e) => {
      const [stream] = e.streams;
      if (!stream) return;
      opts.audioEl.srcObject = stream;
      void opts.audioEl.play().catch(() => {});
      opts.onRemoteStream(stream);
    };
    pc.addTrack(opts.micTrack);

    const dc = pc.createDataChannel("oai-events");
    const conn = new RealtimeConnection(pc, dc, opts.onClose);

    dc.addEventListener("message", (e) => {
      try {
        opts.onEvent(JSON.parse(e.data as string) as RealtimeServerEvent);
      } catch {
        // ignore malformed frames
      }
    });

    const opened = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Timed out connecting to OpenAI")),
        CONNECT_TIMEOUT_MS,
      );
      dc.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      });
    });

    pc.addEventListener("connectionstatechange", () => {
      if (["failed", "closed", "disconnected"].includes(pc.connectionState)) {
        conn.close();
      }
    });

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const sdpRes = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/sdp",
        },
      });
      if (!sdpRes.ok) {
        throw new Error(`OpenAI refused the voice connection (${sdpRes.status})`);
      }
      await pc.setRemoteDescription({ type: "answer", sdp: await sdpRes.text() });
      await opened;
    } catch (err) {
      conn.close(false);
      throw err;
    }

    if (opts.greeting) {
      conn.send({
        type: "response.create",
        response: {
          output_modalities: ["audio"],
          instructions: `Say exactly "${opts.greeting}" and nothing else, then wait for the user to speak.`,
        },
      });
    }
    return conn;
  }

  send(event: Record<string, unknown>): void {
    if (this.dc.readyState === "open") this.dc.send(JSON.stringify(event));
  }

  /** Return a tool's result to the model and let it continue speaking. */
  sendToolResult(callId: string, output: unknown): void {
    this.send({
      type: "conversation.item.create",
      item: { type: "function_call_output", call_id: callId, output: JSON.stringify(output) },
    });
    this.send({ type: "response.create" });
  }

  /** Stop JARVIS mid-sentence. */
  interrupt(): void {
    this.send({ type: "response.cancel" });
    this.send({ type: "output_audio_buffer.clear" });
  }

  close(notify = true): void {
    if (this.closed) return;
    this.closed = true;
    try {
      this.dc.close();
    } catch {}
    // Stop only what this connection added; the mic track stays with the app.
    this.pc.getReceivers().forEach((r) => r.track?.stop());
    this.pc.close();
    if (notify) this.onClose();
  }
}
