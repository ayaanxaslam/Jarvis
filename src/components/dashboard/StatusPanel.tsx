"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { CAPABILITIES } from "@/lib/config/roadmap";
import type { OwnerStatus } from "@/hooks/useOwnerSession";
import { STATE_LABEL, type AssistantState } from "./types";

interface Health {
  ok: boolean;
  config: { openai: boolean; ownerLock: boolean; supabase: boolean };
}

type HealthState =
  | { kind: "loading" }
  | { kind: "ok"; data: Health }
  | { kind: "error" };

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "good" | "warn" | "muted" | "bad";
}) {
  const color = {
    good: "text-emerald-300",
    warn: "text-amber-300",
    muted: "text-slate-500",
    bad: "text-red-300",
  }[tone];
  const dot = {
    good: "bg-emerald-400",
    warn: "bg-amber-400",
    muted: "bg-slate-600",
    bad: "bg-red-400",
  }[tone];
  return (
    <li className="flex items-center justify-between gap-3 py-1.5 text-xs">
      <span className="text-slate-300">{label}</span>
      <span className={`flex items-center gap-1.5 font-mono ${color}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
        {value}
      </span>
    </li>
  );
}

export function StatusPanel({
  state,
  owner,
}: {
  state: AssistantState;
  owner: OwnerStatus;
}) {
  const [health, setHealth] = useState<HealthState>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Health) => setHealth({ kind: "ok", data }))
      .catch((err: unknown) => {
        if ((err as Error).name !== "AbortError") setHealth({ kind: "error" });
      });
    return () => controller.abort();
  }, []);

  const cfg = health.kind === "ok" ? health.data.config : null;

  return (
    <GlassPanel
      title="Assistant status"
      icon={Activity}
      action={
        <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/70">
          {Object.values(CAPABILITIES).filter((c) => c.available).length}/
          {Object.values(CAPABILITIES).length} online
        </span>
      }
    >
      <ul className="divide-y divide-cyan-300/5">
        <Row
          label="Interface"
          value={STATE_LABEL[state]}
          tone={state === "error" ? "bad" : "good"}
        />
        <Row
          label="Server"
          value={
            health.kind === "loading"
              ? "Checking…"
              : health.kind === "ok"
                ? "Online"
                : "Unreachable"
          }
          tone={health.kind === "ok" ? "good" : health.kind === "error" ? "bad" : "muted"}
        />
        <Row
          label="OpenAI key"
          value={cfg ? (cfg.openai ? "Configured" : "Not set") : "—"}
          tone={cfg ? (cfg.openai ? "good" : "warn") : "muted"}
        />
        <Row
          label="Owner lock"
          value={
            owner === "unlocked"
              ? "Unlocked"
              : owner === "locked"
                ? "Locked"
                : owner === "unconfigured"
                  ? "Not set"
                  : "—"
          }
          tone={
            owner === "unlocked" ? "good" : owner === "locked" ? "muted" : owner === "unconfigured" ? "warn" : "muted"
          }
        />
        <Row
          label="Supabase"
          value={cfg ? (cfg.supabase ? "Configured" : "Not set") : "—"}
          tone={cfg ? (cfg.supabase ? "good" : "warn") : "muted"}
        />
      </ul>

      <p className="mb-1 mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
        Capabilities
      </p>
      <ul className="divide-y divide-cyan-300/5">
        {Object.values(CAPABILITIES).map((c) => (
          <Row
            key={c.label}
            label={c.label}
            value={c.available ? "Online" : `Stage ${c.stage}`}
            tone={c.available ? "good" : "muted"}
          />
        ))}
      </ul>
    </GlassPanel>
  );
}
