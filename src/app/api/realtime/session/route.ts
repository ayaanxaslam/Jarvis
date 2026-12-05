import { NextResponse } from "next/server";
import { readJson, requireOwner } from "@/lib/auth/owner";
import { JARVIS_PERSONA, PROPOSE_MEMORY_TOOL, buildContext } from "@/lib/ai/persona";
import { MAX_CONTEXT_MEMORIES } from "@/lib/memory/constants";
import { isRealtimeVoice } from "@/lib/realtime/voices";
import { rateLimit } from "@/lib/security/rate-limit";

const DEFAULT_MODEL = "gpt-realtime-2.1";
const TRANSCRIBE_MODEL = "gpt-4o-mini-transcribe";
const RECENT_MESSAGES = 10;
const RECENT_WINDOW_MS = 48 * 60 * 60 * 1000;

/**
 * Mints a short-lived OpenAI Realtime client secret for the owner's browser.
 * The real OPENAI_API_KEY never leaves the server; the browser gets a key that
 * can only start a session within 60 seconds, with the persona, approved
 * memories and recent context baked in.
 */
export async function POST(request: Request) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const { supabase } = auth.ctx;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not set on the server." },
      { status: 503 },
    );
  }

  // Cost guard: at most 30 new voice sessions per hour (per server instance).
  const limit = rateLimit(`realtime:${auth.ctx.userId}`, 30, 60 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Voice session limit reached. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  const body = await readJson(request);
  const voice = isRealtimeVoice(body.voice) ? body.voice : "cedar";
  const excludeConversation = typeof body.conversationId === "string" ? body.conversationId : null;

  // Context: approved memories + the tail of the most recent earlier conversation.
  const [memoriesRes, lastConvRes] = await Promise.all([
    supabase
      .from("memories")
      .select("content")
      .eq("status", "approved")
      .order("created_at", { ascending: true })
      .limit(MAX_CONTEXT_MEMORIES),
    supabase
      .from("conversations")
      .select("id, updated_at")
      .neq("id", excludeConversation ?? "00000000-0000-0000-0000-000000000000")
      .gte("updated_at", new Date(Date.now() - RECENT_WINDOW_MS).toISOString())
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (memoriesRes.error) console.error("[realtime] memories", memoriesRes.error);
  if (lastConvRes.error) console.error("[realtime] last conversation", lastConvRes.error);

  let recent: { role: string; content: string }[] = [];
  if (lastConvRes.data) {
    const { data } = await supabase
      .from("messages")
      .select("role, content, position, created_at")
      .eq("conversation_id", lastConvRes.data.id)
      .order("position", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(RECENT_MESSAGES);
    recent = (data ?? []).reverse();
  }

  const instructions = JARVIS_PERSONA + buildContext(memoriesRes.data ?? [], recent);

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
        instructions,
        output_modalities: ["audio"],
        tools: [PROPOSE_MEMORY_TOOL],
        tool_choice: "auto",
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
    {
      value: data.value,
      expires_at: data.expires_at,
      context: { memories: memoriesRes.data?.length ?? 0, recentMessages: recent.length },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
