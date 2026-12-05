import { NextResponse } from "next/server";
import { isOwner, isSameOrigin } from "@/lib/auth/owner";
import { JARVIS_PERSONA } from "@/lib/ai/persona";
import { isRealtimeVoice } from "@/lib/realtime/voices";
import { rateLimit } from "@/lib/security/rate-limit";

const DEFAULT_MODEL = "gpt-realtime-2.1";
const TRANSCRIBE_MODEL = "gpt-4o-mini-transcribe";

/**
 * Mints a short-lived OpenAI Realtime client secret for the owner's browser.
 * The real OPENAI_API_KEY never leaves the server; the browser gets a key that
 * can only start a session within 60 seconds, with this persona baked in.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!(await isOwner())) {
    return NextResponse.json({ error: "Locked. Unlock JARVIS first." }, { status: 401 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not set on the server." },
      { status: 503 },
    );
  }

  // Cost guard: at most 30 new voice sessions per hour (per server instance).
  const limit = rateLimit("realtime:owner", 30, 60 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Voice session limit reached. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  let voice = "cedar";
  try {
    const body = (await request.json()) as { voice?: unknown };
    if (isRealtimeVoice(body.voice)) voice = body.voice;
  } catch {
    // default voice
  }

  const upstream = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      expires_after: { anchor: "created_at", seconds: 60 },
      session: {
        type: "realtime",
        model: process.env.OPENAI_REALTIME_MODEL || DEFAULT_MODEL,
        instructions: JARVIS_PERSONA,
        output_modalities: ["audio"],
        audio: {
          input: {
            noise_reduction: { type: "near_field" },
            transcription: { model: TRANSCRIBE_MODEL, language: "en" },
            turn_detection: {
              type: "server_vad",
              create_response: true,
              interrupt_response: true,
            },
          },
          output: { voice },
        },
      },
    }),
    cache: "no-store",
  });

  if (!upstream.ok) {
    // Log details server-side only; never echo OpenAI's raw error to the client.
    const detail = await upstream.text().catch(() => "");
    console.error("Realtime client_secrets failed", upstream.status, detail.slice(0, 500));
    const hint =
      upstream.status === 401 || upstream.status === 403
        ? "OpenAI rejected the API key or its permissions (needs Realtime: Write)."
        : "OpenAI could not start a voice session.";
    return NextResponse.json({ error: hint }, { status: 502 });
  }

  const data = (await upstream.json()) as { value?: string; expires_at?: number };
  if (!data.value) {
    return NextResponse.json({ error: "Unexpected response from OpenAI." }, { status: 502 });
  }
  return NextResponse.json(
    { value: data.value, expires_at: data.expires_at },
    { headers: { "Cache-Control": "no-store" } },
  );
}
