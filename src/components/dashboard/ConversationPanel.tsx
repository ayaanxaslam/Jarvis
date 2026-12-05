"use client";

import { MessageSquare, SendHorizontal } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StageBadge } from "@/components/ui/StageBadge";
import { CAPABILITIES } from "@/lib/config/roadmap";

export type ChatRole = "user" | "assistant" | "system";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
}

function MessageBubble({ message }: { message: ChatMessage }) {
  if (message.role === "system") {
    return (
      <div className="animate-fade-up rounded-xl border border-cyan-300/10 bg-cyan-300/[0.03] px-3 py-2.5 font-mono text-[11px] leading-relaxed text-cyan-200/70">
        {message.content}
      </div>
    );
  }
  const isUser = message.role === "user";
  return (
    <div className={`flex animate-fade-up ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? "rounded-br-md border border-sky-400/30 bg-sky-500/15 text-sky-50"
            : "rounded-bl-md border border-cyan-300/15 bg-white/[0.04] text-slate-100"
        }`}
      >
        {!isUser && (
          <span className="mb-1 block font-display text-[9px] tracking-[0.25em] text-cyan-300">
            JARVIS
          </span>
        )}
        {message.content}
      </div>
    </div>
  );
}

/**
 * Stage 1: renders the message layout only. Messages are interface notices,
 * not AI output. Stage 2 wires the input to POST /api/chat with streaming.
 */
const NOTICES: ChatMessage[] = [
  {
    id: "boot-1",
    role: "system",
    content: "Interface online. Dashboard, tasks and mic test are available.",
  },
  {
    id: "boot-2",
    role: "system",
    content:
      "AI conversation is not connected yet — it is enabled in Stage 2 once an OpenAI key is configured on the server.",
  },
];

export function ConversationPanel() {
  const chat = CAPABILITIES.textChat;

  return (
    <GlassPanel
      title="Conversation"
      icon={MessageSquare}
      className="h-full"
      bodyClassName="flex flex-col gap-3 p-0"
      action={!chat.available ? <StageBadge stage={chat.stage} /> : undefined}
    >
      <div
        className="flex min-h-56 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-4"
        role="log"
        aria-live="polite"
        aria-label="Conversation messages"
      >
        {NOTICES.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}
      </div>

      <form
        className="flex items-end gap-2 border-t border-cyan-300/10 p-3"
        onSubmit={(e) => e.preventDefault()}
      >
        <label htmlFor="chat-input" className="sr-only">
          Message JARVIS
        </label>
        <textarea
          id="chat-input"
          rows={1}
          disabled={!chat.available}
          placeholder={
            chat.available ? "Message JARVIS…" : "Text chat connects in Stage 2"
          }
          className="field max-h-32 min-h-10 resize-none"
        />
        <button
          type="submit"
          disabled={!chat.available}
          className="btn btn-primary h-10 w-10 shrink-0 p-0"
          aria-label="Send message"
        >
          <SendHorizontal className="h-4 w-4" aria-hidden />
        </button>
      </form>
    </GlassPanel>
  );
}
