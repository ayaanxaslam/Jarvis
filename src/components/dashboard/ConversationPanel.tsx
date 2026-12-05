"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, History, MessageSquare, SendHorizontal, Trash2 } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StageBadge } from "@/components/ui/StageBadge";
import { CAPABILITIES } from "@/lib/config/roadmap";
import type { VoiceMessage } from "@/hooks/useVoiceAssistant";
import type { useConversations } from "@/hooks/useConversations";

function MessageBubble({ role, content }: { role: "user" | "assistant"; content: string }) {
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

function formatWhen(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ConversationPanel({
  messages,
  onClear,
  history,
}: {
  messages: VoiceMessage[];
  onClear: () => void;
  history: ReturnType<typeof useConversations>;
}) {
  const chat = CAPABILITIES.textChat;
  const [tab, setTab] = useState<"live" | "history">("live");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, history.openMessages, tab]);

  const tabBtn = (id: "live" | "history", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => {
        setTab(id);
        if (id === "history") void history.reload();
      }}
      className={`rounded-md px-2 py-0.5 text-[11px] transition-colors ${
        tab === id ? "bg-cyan-400/15 text-cyan-100" : "text-slate-400 hover:text-slate-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <GlassPanel
      title="Conversation"
      icon={MessageSquare}
      className="h-full"
      bodyClassName="flex flex-col gap-3 p-0"
      action={
        <div role="tablist" aria-label="Conversation view" className="flex items-center gap-1">
          {tabBtn("live", "Live")}
          {tabBtn("history", "History")}
        </div>
      }
    >
      <div
        ref={logRef}
        className="flex min-h-56 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-4"
        role="log"
        aria-live={tab === "live" ? "polite" : "off"}
        aria-label="Conversation messages"
      >
        {tab === "live" ? (
          messages.length === 0 ? (
            <Notice>
              Say “Hey Jarvis” (or press Talk now) to start a voice conversation. Conversations
              are saved to your account — see History.
            </Notice>
          ) : (
            <>
              {messages.map((m) => (
                <MessageBubble key={m.id} role={m.role} content={m.content} />
              ))}
              <button
                type="button"
                onClick={onClear}
                className="self-center text-[11px] text-slate-500 hover:text-slate-300"
              >
                Clear from screen
              </button>
            </>
          )
        ) : history.openId ? (
          <>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={history.close}
                className="flex items-center gap-1 text-xs text-cyan-300/80 hover:text-cyan-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> All conversations
              </button>
            </div>
            {history.openMessages === null ? (
              <p className="text-xs text-slate-500">Loading…</p>
            ) : history.openMessages.length === 0 ? (
              <Notice>Nothing was said in this conversation.</Notice>
            ) : (
              history.openMessages.map((m) => (
                <MessageBubble key={m.id} role={m.role} content={m.content} />
              ))
            )}
          </>
        ) : history.list.length === 0 ? (
          <Notice>
            {history.error ?? "No saved conversations yet."}
          </Notice>
        ) : (
          <ul className="space-y-1.5">
            {history.list.map((c) => (
              <li key={c.id} className="group flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void history.open(c.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-cyan-300/10 bg-white/[0.02] px-3 py-2 text-left hover:border-cyan-300/30"
                >
                  <History className="h-3.5 w-3.5 shrink-0 text-cyan-300/70" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-slate-100">
                      {c.title ?? "Untitled conversation"}
                    </span>
                    <span className="block font-mono text-[10px] text-slate-500">
                      {formatWhen(c.updated_at)}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Delete this conversation permanently?")) {
                      void history.remove(c.id);
                    }
                  }}
                  className="rounded-md p-1.5 text-slate-500 hover:text-red-300"
                  aria-label={`Delete conversation ${c.title ?? ""}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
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
