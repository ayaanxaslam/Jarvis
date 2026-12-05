# JARVIS — Personal AI Assistant

A personal AI assistant with a futuristic voice-first dashboard, built in
stages with Next.js, TypeScript, Tailwind CSS, OpenAI and Supabase.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design.

## Current stage: 1 — Project setup and dashboard UI

What works now (no API keys needed):

- Dashboard layout: visualiser, conversation panel, date/time, tasks, status,
  quick actions, settings — responsive down to phone width.
- **Mic level test**: uses your microphone *locally* (Web Audio API) to drive
  the visualiser, with working Mute and Stop. No audio leaves the browser.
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
| Stage 4+ | Supabase project (URL, anon key, service role key) — <https://supabase.com> |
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
