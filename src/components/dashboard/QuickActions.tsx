"use client";

import type { ComponentType, SVGProps } from "react";
import {
  Brain,
  CalendarPlus,
  FileText,
  Globe,
  ListPlus,
  Mic,
  Settings,
  Sparkles,
  Zap,
} from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { CAPABILITIES, type CapabilityId } from "@/lib/config/roadmap";

interface QuickActionsProps {
  micLive: boolean;
  onNewTask: () => void;
  onMicTest: () => void;
  onOpenSettings: () => void;
}

interface Action {
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  onClick?: () => void;
  /** If set, the action is disabled until this capability is available. */
  requires?: CapabilityId;
  active?: boolean;
}

export function QuickActions({
  micLive,
  onNewTask,
  onMicTest,
  onOpenSettings,
}: QuickActionsProps) {
  const actions: Action[] = [
    { label: "New task", icon: ListPlus, onClick: onNewTask },
    {
      label: micLive ? "Stop mic test" : "Mic test",
      icon: Mic,
      onClick: onMicTest,
      active: micLive,
    },
    { label: "Settings", icon: Settings, onClick: onOpenSettings },
    { label: "Summarise", icon: Sparkles, requires: "summarise" },
    { label: "Web search", icon: Globe, requires: "webSearch" },
    { label: "Add event", icon: CalendarPlus, requires: "calendar" },
    { label: "Analyse file", icon: FileText, requires: "files" },
    { label: "Memories", icon: Brain, requires: "memory" },
  ];

  return (
    <GlassPanel title="Quick actions" icon={Zap}>
      <div className="grid grid-cols-2 gap-2">
        {actions.map((a) => {
          const cap = a.requires ? CAPABILITIES[a.requires] : null;
          const disabled = cap ? !cap.available : !a.onClick;
          const Icon = a.icon;
          return (
            <button
              key={a.label}
              type="button"
              onClick={a.onClick}
              disabled={disabled}
              aria-pressed={a.active}
              title={
                cap && !cap.available
                  ? `${cap.label} is planned for Stage ${cap.stage} and not implemented yet`
                  : undefined
              }
              className={`btn h-auto flex-col items-start gap-1.5 px-3 py-2.5 text-left ${
                a.active ? "border-emerald-400/50 bg-emerald-400/10" : ""
              }`}
            >
              <Icon className="h-4 w-4 text-cyan-300" aria-hidden />
              <span className="text-xs leading-tight">{a.label}</span>
              {cap && !cap.available && (
                <span className="font-mono text-[9px] uppercase tracking-wider text-slate-500">
                  Stage {cap.stage}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </GlassPanel>
  );
}
