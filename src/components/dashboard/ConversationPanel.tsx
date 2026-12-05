"use client";

import { useEffect, useRef } from "react";
import { MessageSquare, SendHorizontal } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StageBadge } from "@/components/ui/StageBadge";
import { CAPABILITIES } from "@/lib/config/roadmap";
import type { VoiceMessage } from "@/hooks/useVoiceAssistant";

function MessageBubble({ role, content }: Pick<VoiceMessage, "role" | "content">) {
  const isUser = role === "user";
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
        {content}
      </div>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-cyan-300/10 bg-cyan-300/[0.03] px-3 py-2.5 font-mono text-[11px] leading-relaxed text-cyan-200/70">
      {children}
    </div>
  );
}

/**
 * Shows live transcripts of voice conversations (kept in memory only; saved
 * history arrives with Supabase in Stage 4). Typed chat is Stage 2.
 */
export function ConversationPanel({
  messages,
  onClear,
}: {
  messages: VoiceMessage[];
  onClear: () => void;
}) {
  const chat = CAPABILITIES.textChat;
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <GlassPanel
      title="Conversation"
      icon={MessageSquare}
      className="h-full"
      bodyClassName="flex flex-col gap-3 p-0"
      action={
        messages.length > 0 ? (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-cyan-300/80 hover:text-cyan-200"
          >
            Clear
          </button>
        ) : undefined
      }
    >
      <div
        ref={logRef}
        className="flex min-h-56 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-4"
        role="log"
        aria-live="polite"
        aria-label="Conversation messages"
      >
        {messages.length === 0 ? (
          <Notice>
            Say “Hey Jarvis” (or press Talk now) to start a voice conversation.
            What you and JARVIS say will appear here. Transcripts are not saved
            yet.
          </Notice>
        ) : (
          messages.map((m) => <MessageBubble key={m.id} role={m.role} content={m.content} />)
        )}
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
          placeholder={chat.available ? "Message JARVIS…" : "Typing to JARVIS arrives in Stage 2"}
          className="field max-h-32 min-h-10 resize-none"
        />
        {!chat.available && <StageBadge stage={chat.stage} />}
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
