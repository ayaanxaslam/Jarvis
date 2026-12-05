# JARVIS — Architecture

This document describes the target architecture for all six stages, and marks
clearly what exists today versus what is planned. Nothing listed as "planned"
is implemented yet.

## 1. High-level picture

```
 Browser (Next.js client components)                 Server (Next.js on Vercel)                 External
 ─────────────────────────────────────               ─────────────────────────────              ─────────────
 Dashboard UI ──── fetch ───────────────────────────▶ /api/health          (Stage 1) ✅
 Conversation panel ── POST (stream) ──────────────▶ /api/chat            (Stage 2) ─────────▶ OpenAI Responses API
                                                       │  tool calls ─▶ Tool registry ─▶ Supabase / web search
                                                       ▼
                                                     pending confirmation ◀─ user approves in UI
 Voice (WebRTC) ─── POST ──────────────────────────▶ /api/realtime/session (Stage 3) ────────▶ OpenAI: mint ephemeral key
       └──────────── WebRTC audio, ephemeral key only ──────────────────────────────────────▶ OpenAI Realtime API
       └──── tool call events ─▶ POST /api/tools/execute (Stage 5, server validates + confirms)
 Browser ── /api/auth/*, /api/tasks, /api/memories, /api/conversations ── HTTP-only cookies ──▶ Supabase Auth + Postgres (RLS)  (Stage 4)
```

Key principles

1. **The browser never holds a long-lived secret.** `OPENAI_API_KEY` is only
   read in server code (files import `server-only`, so a client import fails
   the build). Voice uses a short-lived ephemeral key minted per session by the
   server. `SUPABASE_URL` and `SUPABASE_ANON_KEY` are not secret; the server
   hands them to the browser at runtime (no `NEXT_PUBLIC_` prefix is used).
   The Supabase **service role key is not used at all**: it bypasses RLS and a
   single-user app never needs that. Anything needing elevated rights (usage
   counters, scheduled reminders) runs inside Supabase as security-definer SQL
   functions, `pg_cron` jobs or Edge Functions.
2. **Single user.** JARVIS has exactly one account (the owner). Supabase
   sign-ups are disabled, and every API route also checks that the session
   belongs to the owner, so the public URL cannot spend OpenAI credit or read
   data.
3. **The model proposes, the server disposes.** The model can only *request* a
   tool from a fixed registry. The server validates arguments against a schema,
   checks the user's identity and limits, and — for risky tools — parks the call
   as a *pending action* until the user clicks Approve in the UI.
4. **No arbitrary code execution.** There is no shell/eval tool and none will be
   added. Tools are plain TypeScript functions with typed, validated inputs.
5. **Data is per-user and protected by Row Level Security** in Supabase, so even
   a bug in an API route cannot read another user's rows with the anon key.
6. **Costs are bounded** by per-user rate limits and daily token/minute budgets
   enforced on the server before any OpenAI call.

## 2. Folder structure

```
Jarvis/
├─ docs/
│  └─ ARCHITECTURE.md            this file
├─ public/                        static assets
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx               fonts, metadata, <body>
│  │  ├─ page.tsx                 renders the dashboard              ✅ Stage 1
│  │  ├─ globals.css              theme tokens, glass utilities      ✅ Stage 1
│  │  └─ api/
│  │     ├─ health/route.ts       config + readiness check            ✅ Stage 1
│  │     ├─ chat/route.ts         streaming text chat + tools         ⏳ Stage 2
│  │     ├─ realtime/session/     ephemeral key for WebRTC voice      ✅ Stage 3
│  │     ├─ auth/                 login / logout / session            ✅ Stage 4
│  │     ├─ tasks/                task CRUD                           ✅ Stage 4
│  │     ├─ memories/             list / add / propose / approve / forget ✅ Stage 4
│  │     ├─ conversations/        saved voice conversations           ✅ Stage 4
│  │     └─ tools/                execute + confirm pending actions   ⏳ Stage 5
│  ├─ components/
│  │  ├─ ui/                      GlassPanel, StageBadge, primitives  ✅ Stage 1
│  │  └─ dashboard/               Visualizer, panels, settings        ✅ Stage 1
│  ├─ hooks/                      useAuth, useTasks, useMemories, useVoiceAssistant, … ✅
│  ├─ lib/
│  │  ├─ config/                  roadmap/capability flags            ✅ Stage 1
│  │  ├─ stores/                  browser-local stores                ✅ Stage 1
│  │  ├─ env.server.ts            validated server env (server-only)  ⏳ Stage 2
│  │  ├─ ai/                      OpenAI client, persona prompt       ⏳ Stage 2
│  │  ├─ realtime/                WebRTC session manager              ⏳ Stage 3
│  │  ├─ supabase/                server client (cookies)             ✅ Stage 4
│  │  ├─ auth/                    owner check for every API route     ✅ Stage 4
│  │  ├─ memory/                  shared memory constants             ✅ Stage 4
│  │  ├─ tools/                   registry, types, definitions/*      ⏳ Stage 5
│  │  └─ security/                auth guard, rate limit, budgets     ⏳ Stage 2→6
│  └─ types/
└─ supabase/
   └─ migrations/                 SQL schema + RLS policies           ✅ Stage 4
```

## 3. Subsystems

### 3.1 Intelligence (Stage 2)
- `POST /api/chat` uses the official `openai` SDK on the server with the
  Responses API, streaming tokens back to the browser.
- A single persona/system prompt lives in `src/lib/ai/persona.ts` so text and
  voice share the same personality (professional, concise, dry wit).
- Conversation history: in Stage 2 it is kept per browser session; in Stage 4
  it moves to Supabase (`conversations`, `messages`).

### 3.2 Voice (Stage 3)
- Speech-to-speech over **WebRTC** with the OpenAI Realtime API.
- Flow: browser → `POST /api/realtime/session` (authenticated, rate limited) →
  server mints an **ephemeral client secret** with the persona, voice and tool
  list baked in → browser opens the peer connection with that secret only.
- Server-side voice activity detection lets the user **interrupt** JARVIS;
  the client cancels the in-flight response and flushes playback.
- Mute = disable the mic track; Stop = close the peer connection and tracks.
- The Stage 1 visualiser already accepts a live `AnalyserNode`, so Stage 3
  will feed it both the mic and the remote (JARVIS) audio stream.

### 3.2.1 Wake word ("Hey Jarvis")
- Runs **entirely on-device**: an AudioWorklet (`public/worklets/pcm-capture.js`)
  downsamples the mic to 16 kHz and the openWakeWord models
  (`public/wakeword/`, CC BY-NC-SA 4.0) run in ONNX Runtime Web (CPU/wasm).
- Pipeline port lives in `src/lib/wakeword/detector.ts`; a detection needs
  3 consecutive 80 ms frames >= 0.5 (rejects near-misses like "Hey Travis").
- Only after the wake word is heard does the app request an ephemeral key and
  open the OpenAI session; JARVIS's first words are always "Hi, sir."
- Conversation returns to wake-word listening after 30 s of silence, with a
  15-minute hard cap per conversation.

### 3.3 Accounts, memory and history (Stage 4 — built)
- **Sign-in**: Supabase email + password through `/api/auth/login`. The session
  lives in HTTP-only cookies set by the server (`@supabase/ssr`); the browser
  never talks to Supabase directly. Sign-ups are disabled in Supabase and every
  route also requires the signed-in email to equal `JARVIS_OWNER_EMAIL`
  (fail-closed if unset). Login is rate limited (5/min per IP).
- **Tables** (`supabase/migrations/`): `conversations`, `messages`,
  `memories`, `tasks`. Every row has `user_id` defaulting to `auth.uid()`; RLS
  allows only the owner's rows; messages are append-only (no UPDATE grant) and
  can only be inserted into the user's own conversations. `anon` has no access.
- **Memory is user-approved**: during voice, the model can call the
  `propose_memory` tool → stored as `pending` → shown in the Memory panel →
  used in future conversations only after you press **Keep**. Memories you type
  yourself are kept immediately. Up to 50 kept memories are put into each new
  voice session's instructions.
- **Conversations**: each voice conversation is a row; transcripts of both
  sides are saved as they arrive. The last few messages of a recent
  conversation (within 48 h) are given to the next session for continuity.
  The History tab lists, opens and deletes them.
- **Tasks** are CRUD over `/api/tasks` with optimistic UI.

### 3.4 Tool system (Stage 5)
Each tool is one file in `src/lib/tools/definitions/` exporting:

```ts
interface ToolDefinition<Input, Output> {
  name: string;                 // e.g. "create_task"
  description: string;          // shown to the model
  inputSchema: ZodType<Input>;  // validated on the server before running
  risk: "read" | "write" | "destructive" | "external";
  requiresConfirmation: boolean; // forced true for destructive/external
  execute(input: Input, ctx: ToolContext): Promise<Output>;
}
```

- `registry.ts` is the **only** place tools are listed. The model's tool list
  is generated from it; anything not in it is rejected.
- Confirmation is required for: sending messages, deleting data, purchases,
  modifying important files, and any external side effect. Such calls are
  written to `pending_actions` and returned to the UI as an approval card;
  execution happens only on `POST /api/tools/confirm` from the signed-in user.
- Planned tools: tasks CRUD, calendar CRUD, web search (OpenAI web search tool),
  summarise text/file, file Q&A on user uploads, propose/forget memory.

### 3.5 Security (built in from Stage 2, audited in Stage 6)
- Secrets only in server env vars; `.env*` is git-ignored (only
  `.env.example` is committed). No Supabase service role key anywhere in the app.
- Owner-only access: sign-ups disabled in Supabase + owner check in every route.
  Mutating routes also reject requests from other origins.
- Supabase Auth with HTTP-only cookie sessions (`@supabase/ssr`).
- Every API route checks the session; RLS policies use `auth.uid()`.
- Rate limiting + daily budgets per user (tokens for chat, minutes for voice),
  stored in the `usage` table; hard caps via env vars.
- Input size limits on chat messages and file uploads.
- Security headers (CSP, Permissions-Policy allowing mic only on self).

## 4. Stage plan

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | Project setup, dashboard UI, local tasks, mic-level test, health check | ✅ Built |
| 2 | OpenAI text chat (streaming), persona, server env validation, basic rate limit | ⏳ |
| 3 | Realtime voice over WebRTC, ephemeral keys, interruption, mute/stop, on-device "Hey Jarvis" wake word | ✅ Built (needs live key to verify end to end) |
| 4 | Supabase auth (replaces the passphrase), schema + RLS, persistent conversations, approved memory, task sync | ✅ Built (RLS verified; sign-in needs your account to verify end to end) |
| 5 | Tool registry, confirmations, tasks/calendar in DB, web search, files | ⏳ |
| 6 | Tests, security review, headers, budgets, Vercel deployment | ⏳ |
