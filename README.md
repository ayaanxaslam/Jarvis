# JARVIS — Personal AI Assistant

A personal AI assistant with a futuristic voice-first dashboard, built in
stages with Next.js, TypeScript, Tailwind CSS, OpenAI and Supabase.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design.

## Sign-in (Stage 4)

JARVIS has one owner account, stored in Supabase Auth.

1. In Supabase → **Authentication → Sign In / Providers**, turn **off**
   "Allow new users to sign up".
2. **Authentication → Users → Add user → Create new user**: your email and a
   strong password, with **Auto Confirm User** ticked.
3. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY` (the publishable key) and
   `JARVIS_OWNER_EMAIL` (the same email) in `.env.local` and in Vercel.
4. Open the app and sign in. Any other account is refused, even with a
   correct password.

The database schema and Row Level Security policies are in
`supabase/migrations/`.

## Voice: "Hey Jarvis"

1. Set `OPENAI_API_KEY` in `.env.local` and in Vercel.
2. Sign in, press **Activate JARVIS** and allow the microphone.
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
- **Tasks**: add / complete / delete, synced to your account (Stage 4).
  Tasks saved in the browser before Stage 4 can be imported once.
- **Settings**: clock format, reduced motion, preferred voice — saved locally.
- **`GET /api/health`**: reports *whether* server keys are configured (never
  their values).

Stage 4 added: Supabase email sign-in, saved voice conversations (History
tab), user-approved memory (JARVIS proposes, you keep or reject), and task sync.

Not built yet, and shown as disabled with a stage badge in the UI: AI text
chat (Stage 2), calendar, web search and files (Stage 5).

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
