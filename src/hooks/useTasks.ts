"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { clearLegacyTasks, readLegacyTasks, type LegacyTask } from "@/lib/stores/tasks";

export interface Task {
  id: string;
  title: string;
  done: boolean;
  created_at: string;
  completed_at: string | null;
}

export const MAX_TASK_TITLE = 200;

/** Tasks stored in Supabase, with optimistic updates. */
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [legacy, setLegacy] = useState<LegacyTask[]>([]);

  const reload = useCallback(async () => {
    try {
      const data = await api<{ tasks: Task[] }>("/api/tasks");
      setTasks(data.tasks);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ tasks: Task[] }>("/api/tasks")
      .then((d) => !cancelled && setTasks(d.tasks))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Could not load tasks."))
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
        setLegacy(readLegacyTasks());
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fail = (e: unknown) => {
    setError(e instanceof Error ? e.message : "Something went wrong.");
    void reload();
  };

  const add = async (title: string) => {
    const clean = title.trim().slice(0, MAX_TASK_TITLE);
    if (!clean) return;
    try {
      const { tasks: created } = await api<{ tasks: Task[] }>("/api/tasks", {
        method: "POST",
        body: { title: clean },
      });
      setTasks((prev) => [...created, ...prev]);
      setError(null);
    } catch (e) {
      fail(e);
    }
  };

  const toggle = async (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    const done = !task.done;
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done } : t)));
    try {
      await api(`/api/tasks/${id}`, { method: "PATCH", body: { done } });
    } catch (e) {
      fail(e);
    }
  };

  const remove = async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      await api(`/api/tasks/${id}`, { method: "DELETE" });
    } catch (e) {
      fail(e);
    }
  };

  const clearCompleted = async () => {
    setTasks((prev) => prev.filter((t) => !t.done));
    try {
      await api("/api/tasks?completed=true", { method: "DELETE" });
    } catch (e) {
      fail(e);
    }
  };

  /** One-time import of tasks saved in this browser before Stage 4. */
  const importLegacy = async () => {
    if (legacy.length === 0) return;
    try {
      await api("/api/tasks", { method: "POST", body: { tasks: legacy } });
      clearLegacyTasks();
      setLegacy([]);
      await reload();
    } catch (e) {
      fail(e);
    }
  };

  const dismissLegacy = () => {
    clearLegacyTasks();
    setLegacy([]);
  };

  return {
    tasks,
    loading,
    error,
    add,
    toggle,
    remove,
    clearCompleted,
    legacyCount: legacy.length,
    importLegacy,
    dismissLegacy,
  };
}
