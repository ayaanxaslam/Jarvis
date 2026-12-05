"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import {
  DEFAULT_SETTINGS,
  REALTIME_VOICES,
  settingsStore,
  type MotionPreference,
  type RealtimeVoice,
  type Settings,
} from "@/lib/stores/settings";
import { tasksStore } from "@/lib/stores/tasks";

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  unlocked: boolean;
  onLock: () => void;
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex self-start rounded-xl border border-cyan-300/15 bg-black/40 p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
            value === o.value
              ? "bg-cyan-400/20 text-cyan-50 shadow-[inset_0_0_0_1px_rgba(103,232,249,0.4)]"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SettingRow({
  title,
  hint,
  children,
}: {
  title: React.ReactNode;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm text-slate-100">{title}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function SettingsDialog({
  open,
  onClose,
  settings,
  onChange,
  unlocked,
  onLock,
}: SettingsDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const clearLocalData = () => {
    const ok = window.confirm(
      "Delete all tasks and settings stored in this browser? This cannot be undone.",
    );
    if (!ok) return;
    tasksStore.set([]);
    settingsStore.set(DEFAULT_SETTINGS);
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        // Click on the backdrop (the dialog element itself) closes it.
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="settings-title"
      className="glass m-auto w-[min(100%-2rem,32rem)] p-0 text-slate-100 backdrop:bg-black/70"
    >
      <div className="flex items-center justify-between border-b border-cyan-300/10 px-5 py-4">
        <h2
          id="settings-title"
          className="font-display text-xs font-semibold uppercase tracking-[0.25em] text-cyan-200"
        >
          Settings
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="btn h-8 w-8 p-0"
          aria-label="Close settings"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="divide-y divide-cyan-300/5 px-5">
        <SettingRow title="Clock format">
          <Segmented
            label="Clock format"
            value={settings.clock24h ? "24" : "12"}
            options={[
              { value: "12", label: "12-hour" },
              { value: "24", label: "24-hour" },
            ]}
            onChange={(v) => onChange({ clock24h: v === "24" })}
          />
        </SettingRow>

        <SettingRow title="Motion" hint="Reduce animation of the visualiser and panels.">
          <Segmented<MotionPreference>
            label="Motion"
            value={settings.motion}
            options={[
              { value: "system", label: "System" },
              { value: "reduced", label: "Reduced" },
              { value: "full", label: "Full" },
            ]}
            onChange={(v) => onChange({ motion: v })}
          />
        </SettingRow>

        <SettingRow
          title="JARVIS voice"
          hint="Used from the next conversation."
        >
          <select
            value={settings.voice}
            onChange={(e) => onChange({ voice: e.target.value as RealtimeVoice })}
            className="field w-auto capitalize sm:min-w-36"
            aria-label="JARVIS voice"
          >
            {REALTIME_VOICES.map((v) => (
              <option key={v} value={v} className="bg-slate-900">
                {v}
              </option>
            ))}
          </select>
        </SettingRow>

        {unlocked && (
          <SettingRow
            title="Lock JARVIS"
            hint="Signs this browser out. Voice needs the passphrase again."
          >
            <button
              type="button"
              onClick={() => {
                onLock();
                onClose();
              }}
              className="btn"
            >
              Lock now
            </button>
          </SettingRow>
        )}

        <SettingRow
          title="Local data"
          hint="Tasks and settings are stored only in this browser."
        >
          <button type="button" onClick={clearLocalData} className="btn btn-danger">
            Clear local data
          </button>
        </SettingRow>
      </div>
    </dialog>
  );
}
