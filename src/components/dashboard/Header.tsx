"use client";

import { Settings as SettingsIcon } from "lucide-react";
import type { AssistantState } from "./types";
import { STATE_LABEL } from "./types";

const DOT: Record<AssistantState, string> = {
  offline: "bg-slate-500",
  starting: "bg-amber-400 animate-blink",
  sleeping: "bg-cyan-400",
  waking: "bg-amber-400 animate-blink",
  listening: "bg-emerald-400 animate-blink",
  thinking: "bg-sky-400 animate-blink",
  speaking: "bg-cyan-300 animate-blink",
  muted: "bg-slate-400",
  error: "bg-red-400",
};

export function Header({
  state,
  onOpenSettings,
}: {
  state: AssistantState;
  onOpenSettings: () => void;
}) {
  return (
    <header className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div
          className="relative grid h-9 w-9 place-items-center rounded-full border border-cyan-300/40 shadow-[0_0_24px_-4px_rgba(34,211,238,0.7)]"
          aria-hidden
        >
          <div className="h-3 w-3 rounded-full bg-cyan-300 shadow-[0_0_14px_2px_rgba(34,211,238,0.9)]" />
        </div>
        <div>
          <h1 className="font-display text-lg font-bold tracking-[0.35em] text-cyan-50">
            J.A.R.V.I.S.
          </h1>
          <p className="text-[11px] tracking-wide text-slate-400">
            Personal assistant interface
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div
          className="hidden items-center gap-2 rounded-full border border-cyan-300/15 bg-black/30 px-3 py-1.5 text-xs text-cyan-100 sm:flex"
          role="status"
          aria-live="polite"
        >
          <span className={`h-2 w-2 rounded-full ${DOT[state]}`} aria-hidden />
          {STATE_LABEL[state]}
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="btn h-9 w-9 p-0"
          aria-label="Open settings"
        >
          <SettingsIcon className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </header>
  );
}
