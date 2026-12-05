-- JARVIS core schema (Stage 4)
-- Every table is per-user and protected by Row Level Security: a signed-in
-- user can only ever read or change rows where user_id = their own id.
-- The anon (signed-out) role gets no access at all.

-- ── Helpers ──────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── Conversations ────────────────────────────────────────────────────────
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text check (char_length(title) <= 120),
  source text not null default 'voice' check (source in ('voice', 'text')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);
create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

-- ── Messages (transcripts) ───────────────────────────────────────────────
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 20000),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx
  on public.messages (conversation_id, position, created_at);
create index messages_user_idx on public.messages (user_id);

-- Keep the parent conversation's updated_at fresh. Runs with the caller's
-- rights, so RLS still applies.
create or replace function public.touch_conversation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;
create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- ── Memories (user-approved facts) ───────────────────────────────────────
-- JARVIS may only PROPOSE a memory (status 'pending'); it is used as context
-- only after the user approves it.
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved')),
  source text not null default 'user' check (source in ('user', 'assistant')),
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
create index memories_user_status_idx
  on public.memories (user_id, status, created_at desc);

-- ── Tasks ────────────────────────────────────────────────────────────────
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create index tasks_user_created_idx on public.tasks (user_id, created_at desc);
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ── Privileges ───────────────────────────────────────────────────────────
revoke all on public.conversations, public.messages, public.memories, public.tasks from anon;
grant select, insert, update, delete
  on public.conversations, public.memories, public.tasks to authenticated;
-- Transcripts are append-only: no update grant.
grant select, insert, delete on public.messages to authenticated;

-- ── Row Level Security ───────────────────────────────────────────────────
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.memories enable row level security;
alter table public.tasks enable row level security;

-- conversations
create policy "conversations: read own" on public.conversations
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "conversations: create own" on public.conversations
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "conversations: update own" on public.conversations
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "conversations: delete own" on public.conversations
  for delete to authenticated using ((select auth.uid()) = user_id);

-- messages (must belong to one of the user's own conversations)
create policy "messages: read own" on public.messages
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "messages: create own" on public.messages
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  );
create policy "messages: delete own" on public.messages
  for delete to authenticated using ((select auth.uid()) = user_id);

-- memories
create policy "memories: read own" on public.memories
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "memories: create own" on public.memories
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "memories: update own" on public.memories
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "memories: delete own" on public.memories
  for delete to authenticated using ((select auth.uid()) = user_id);

-- tasks
create policy "tasks: read own" on public.tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "tasks: create own" on public.tasks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "tasks: update own" on public.tasks
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "tasks: delete own" on public.tasks
  for delete to authenticated using ((select auth.uid()) = user_id);
