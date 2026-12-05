"use client";

import { CalendarDays } from "lucide-react";
import { useClock } from "@/hooks/useClock";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { StageBadge } from "@/components/ui/StageBadge";
import { CAPABILITIES } from "@/lib/config/roadmap";

export function TodayPanel({ clock24h }: { clock24h: boolean }) {
  const now = useClock();
  const date = now === null ? null : new Date(now);

  const time = date
    ? date.toLocaleTimeString(undefined, {
        hour: clock24h ? "2-digit" : "numeric",
        minute: "2-digit",
        hour12: !clock24h,
      })
    : "--:--";
  const seconds = date ? String(date.getSeconds()).padStart(2, "0") : "--";
  const dateLine = date
    ? date.toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : " ";

  // Fraction of the day elapsed, shown as a thin progress line.
  const dayProgress = date
    ? (date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds()) /
      86400
    : 0;

  return (
    <GlassPanel title="Today" icon={CalendarDays}>
      <div className="flex items-baseline gap-2">
        <time
          dateTime={date?.toISOString()}
          className="font-mono text-4xl font-light tabular-nums tracking-tight text-cyan-50"
          suppressHydrationWarning
        >
          {time}
        </time>
        <span className="font-mono text-sm tabular-nums text-cyan-300/70">
          {seconds}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-300">{dateLine}</p>
      <div
        className="mt-3 h-px w-full bg-cyan-300/10"
        role="progressbar"
        aria-label="Day elapsed"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(dayProgress * 100)}
      >
        <div
          className="h-px bg-gradient-to-r from-cyan-400 to-sky-500 shadow-[0_0_8px_rgba(34,211,238,0.8)]"
          style={{ width: `${dayProgress * 100}%` }}
        />
      </div>

      <div className="mt-4 rounded-xl border border-dashed border-slate-600/40 px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-300">Schedule</p>
          <StageBadge stage={CAPABILITIES.calendar.stage} />
        </div>
        <p className="mt-1 text-xs text-slate-500">
          No calendar connected yet. Events will appear here once calendar
          management is built.
        </p>
      </div>
    </GlassPanel>
  );
}
