-- Supabase grants all table privileges to `authenticated` by default.
-- Transcripts are append-only, so remove UPDATE explicitly (RLS already had
-- no update policy; this makes attempts fail loudly instead of silently).
revoke update, truncate, references, trigger on public.messages from authenticated;
revoke truncate, references, trigger
  on public.conversations, public.memories, public.tasks from authenticated;
