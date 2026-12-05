"use client";

import { useState } from "react";
import { Brain, Check, Plus, X } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import type { useMemories } from "@/hooks/useMemories";

export const MEMORY_PANEL_ID = "memories";

export function MemoryPanel({ m }: { m: ReturnType<typeof useMemories> }) {
  const [draft, setDraft] = useState("");

  return (
    <GlassPanel
      id={MEMORY_PANEL_ID}
      title="Memory"
      icon={Brain}
      action={
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          {m.approved.length} kept{m.pending.length ? ` · ${m.pending.length} to review` : ""}
        </span>
      }
    >
      {m.pending.length > 0 && (
        <div className="mb-3 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-300/90">
            JARVIS would like to remember
          </p>
          {m.pending.map((mem) => (
            <div
              key={mem.id}
              className="flex animate-fade-up items-start gap-2 rounded-xl border border-amber-300/25 bg-amber-300/5 px-3 py-2"
            >
              <p className="min-w-0 flex-1 text-sm text-slate-100">{mem.content}</p>
              <button
                type="button"
                onClick={() => void m.approve(mem.id)}
                className="btn h-7 px-2 py-0 text-xs"
                aria-label={`Approve memory: ${mem.content}`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden />
                Keep
              </button>
              <button
                type="button"
                onClick={() => void m.remove(mem.id)}
                className="btn btn-danger h-7 px-2 py-0 text-xs"
                aria-label={`Reject memory: ${mem.content}`}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void m.add(draft);
          setDraft("");
        }}
      >
        <label htmlFor="memory-input" className="sr-only">
          Add a memory
        </label>
        <input
          id="memory-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={500}
          placeholder="Tell JARVIS something to remember…"
          autoComplete="off"
          className="field"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="btn btn-primary h-[38px] w-[38px] shrink-0 p-0"
          aria-label="Add memory"
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </form>

      {m.error && (
        <p className="mt-2 text-xs text-red-300" role="alert">
          {m.error}
        </p>
      )}

      {m.loading ? (
        <p className="py-4 text-center text-xs text-slate-500">Loading…</p>
      ) : m.approved.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500">
          Nothing remembered yet. Add something, or tell JARVIS a preference.
        </p>
      ) : (
        <ul className="mt-3 max-h-56 space-y-1 overflow-y-auto pr-1">
          {m.approved.map((mem) => (
            <li
              key={mem.id}
              className="group flex items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.02]"
            >
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-300" aria-hidden />
              <span className="min-w-0 flex-1 text-sm text-slate-200">{mem.content}</span>
              <button
                type="button"
                onClick={() => void m.remove(mem.id)}
                className="rounded-md p-1 text-slate-500 opacity-100 transition hover:text-red-300 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                aria-label={`Forget: ${mem.content}`}
                title="Forget"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 border-t border-cyan-300/5 pt-3 text-[11px] text-slate-500">
        JARVIS only uses memories you&apos;ve kept.
      </p>
    </GlassPanel>
  );
}
