# JARVIS — Personal AI Assistant

A personal AI assistant with a futuristic voice-first dashboard, built in
stages with Next.js, TypeScript, Tailwind CSS, OpenAI and Supabase.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design.

## Voice: "Hey Jarvis"

1. Set `OPENAI_API_KEY` and `JARVIS_PASSWORD` (12+ characters) in `.env.local`
   and in Vercel.
2. Open the app, unlock with your passphrase, press **Activate JARVIS** and
   allow the microphone.
3. Say "Hey Jarvis" — JARVIS replies "Hi, sir." and the conversation begins.
   Interrupt by talking over it; **Mute**, **End chat** and **Stop** are on
   the voice panel.

Wake-word detection runs on your device; audio goes to OpenAI only after the
wake word (or **Talk now**).

## Stage 1 — Project setup and dashboard UI

Also built:

- Dashboard layout: visualiser, conversation panel, date/time, tasks, status,
  quick actions, settings — responsive down to phone width.
- **Voice visualiser** driven by your mic (and JARVIS's voice during a
  conversation).
- **Tasks**: add / complete / delete, saved in this browser's `localStorage`
  only (moves to Supabase in Stage 4–5).
- **Settings**: clock format, reduced motion, preferred voice — saved locally.
- **`GET /api/health`**: reports *whether* server keys are configured (never
  their values).

Not built yet, and shown as disabled with a stage badge in the UI: AI text
chat (Stage 2), voice conversation (Stage 3), memory/sync (Stage 4), calendar,
web search and files (Stage 5).

## Requirements

| Needed for | What |
| --- | --- |
| All stages | Node.js 20.9+ (22 recommended), npm |
| Stage 2+ | OpenAI API key with billing enabled — <https://platform.openai.com/api-keys> |
| Stage 3 | Same key with Realtime API access; a browser with WebRTC + mic (Chrome, Edge, Safari) |
| Stage 4+ | Supabase project: `SUPABASE_URL` and `SUPABASE_ANON_KEY` (publishable key) — <https://supabase.com>. Sign-ups disabled; single owner account |
| Stage 6 | Vercel account, ideally with the repo on GitHub |

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in keys as stages require them
npm run dev
```

Open <http://localhost:3000>.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build (also type-checks) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript only |
