"use client";

import { useState } from "react";
import { Check, ListTodo, Plus, Trash2 } from "lucide-react";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { useTasks } from "@/lib/stores/tasks";

export const TASK_INPUT_ID = "task-input";

export function TasksPanel() {
  const { tasks, add, toggle, remove, clearCompleted, maxTitle } = useTasks();
  const [draft, setDraft] = useState("");

  const open = tasks.filter((t) => !t.done).length;
  const done = tasks.length - open;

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
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add(draft);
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
          maxLength={maxTitle}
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

      {tasks.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">
          No tasks yet. Add one above.
        </p>
      ) : (
        <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {tasks.map((t) => (
            <li
              key={t.id}
              className="group flex animate-fade-up items-center gap-3 rounded-xl border border-transparent px-2 py-1.5 hover:border-cyan-300/10 hover:bg-white/[0.02]"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={t.done}
                aria-label={`Mark "${t.title}" as ${t.done ? "not done" : "done"}`}
                onClick={() => toggle(t.id)}
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  t.done
                    ? "border-cyan-400 bg-cyan-400/80 text-slate-950"
                    : "border-cyan-300/30 hover:border-cyan-300/70"
                }`}
              >
                {t.done && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />}
              </button>
              <span
                className={`min-w-0 flex-1 break-words text-sm ${
                  t.done ? "text-slate-500 line-through" : "text-slate-100"
                }`}
              >
                {t.title}
              </span>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="rounded-md p-1 text-slate-500 opacity-100 transition hover:text-red-300 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                aria-label={`Delete "${t.title}"`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-cyan-300/5 pt-3">
        <p className="text-[11px] text-slate-500">
          Saved in this browser only · cloud sync in Stage 4
        </p>
        {done > 0 && (
          <button
            type="button"
            onClick={clearCompleted}
            className="text-[11px] text-cyan-300/80 hover:text-cyan-200"
          >
            Clear completed
          </button>
        )}
      </div>
    </GlassPanel>
  );
}
