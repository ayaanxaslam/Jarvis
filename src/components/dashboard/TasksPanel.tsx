"use client";

import { useState } from "react";
import { Check, ListTodo, Plus, Trash2 } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { MAX_TASK_TITLE, useTasks } from "@/hooks/useTasks";

export const TASK_INPUT_ID = "task-input";

export function TasksPanel() {
  const t = useTasks();
  const [draft, setDraft] = useState("");

  const open = t.tasks.filter((x) => !x.done).length;
  const done = t.tasks.length - open;

  return (
    <GlassPanel
      id="tasks"
      title="Tasks"
      icon={ListTodo}
      action={
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          {open} open · {done} done
        </span>
      }
    >
      {t.legacyCount > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/5 px-3 py-2 text-xs text-cyan-100">
          <span>
            {t.legacyCount} task{t.legacyCount === 1 ? "" : "s"} saved in this browser from before.
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={() => void t.importLegacy()} className="btn px-2 py-1 text-xs">
              Import
            </button>
            <button
              type="button"
              onClick={t.dismissLegacy}
              className="text-slate-400 hover:text-slate-200"
            >
              Discard
            </button>
          </span>
        </div>
      )}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void t.add(draft);
          setDraft("");
        }}
      >
        <label htmlFor={TASK_INPUT_ID} className="sr-only">
          New task
        </label>
        <input
          id={TASK_INPUT_ID}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={MAX_TASK_TITLE}
          placeholder="Add a task…"
          autoComplete="off"
          className="field"
        />
        <button
          type="submit"
          className="btn btn-primary h-[38px] w-[38px] shrink-0 p-0"
          disabled={!draft.trim()}
          aria-label="Add task"
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </form>

      {t.error && (
        <p className="mt-2 text-xs text-red-300" role="alert">
          {t.error}
        </p>
      )}

      {t.loading ? (
        <p className="py-6 text-center text-xs text-slate-500">Loading tasks…</p>
      ) : t.tasks.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">No tasks yet. Add one above.</p>
      ) : (
        <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {t.tasks.map((task) => (
            <li
              key={task.id}
              className="group flex animate-fade-up items-center gap-3 rounded-xl border border-transparent px-2 py-1.5 hover:border-cyan-300/10 hover:bg-white/[0.02]"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={task.done}
                aria-label={`Mark "${task.title}" as ${task.done ? "not done" : "done"}`}
                onClick={() => void t.toggle(task.id)}
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  task.done
                    ? "border-cyan-400 bg-cyan-400/80 text-slate-950"
                    : "border-cyan-300/30 hover:border-cyan-300/70"
                }`}
              >
                {task.done && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />}
              </button>
              <span
                className={`min-w-0 flex-1 break-words text-sm ${
                  task.done ? "text-slate-500 line-through" : "text-slate-100"
                }`}
              >
                {task.title}
              </span>
              <button
                type="button"
                onClick={() => void t.remove(task.id)}
                className="rounded-md p-1 text-slate-500 opacity-100 transition hover:text-red-300 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                aria-label={`Delete "${task.title}"`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-cyan-300/5 pt-3">
        <p className="text-[11px] text-slate-500">Synced to your account</p>
        {done > 0 && (
          <button
            type="button"
            onClick={() => void t.clearCompleted()}
            className="text-[11px] text-cyan-300/80 hover:text-cyan-200"
          >
            Clear completed
          </button>
        )}
      </div>
    </GlassPanel>
  );
}
