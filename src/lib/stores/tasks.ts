"use client";

import { createLocalStore, useLocalStore } from "./local-store";

export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
}

const MAX_TITLE = 200;

function parseTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (t): t is Task =>
      !!t &&
      typeof t.id === "string" &&
      typeof t.title === "string" &&
      typeof t.done === "boolean" &&
      typeof t.createdAt === "number",
  );
}

/** Browser-local task list. Replaced by Supabase-backed tasks in Stage 4–5. */
export const tasksStore = createLocalStore<Task[]>(
  "jarvis.tasks.v1",
  [],
  parseTasks,
);

export function useTasks() {
  const tasks = useLocalStore(tasksStore);

  const add = (title: string) => {
    const clean = title.trim().slice(0, MAX_TITLE);
    if (!clean) return;
    tasksStore.set((prev) => [
      {
        id: crypto.randomUUID(),
        title: clean,
        done: false,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
  };
  const toggle = (id: string) =>
    tasksStore.set((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    );
  const remove = (id: string) =>
    tasksStore.set((prev) => prev.filter((t) => t.id !== id));
  const clearCompleted = () =>
    tasksStore.set((prev) => prev.filter((t) => !t.done));

  return { tasks, add, toggle, remove, clearCompleted, maxTitle: MAX_TITLE };
}
