"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api/client";

export interface Memory {
  id: string;
  content: string;
  status: "pending" | "approved";
  source: "user" | "assistant";
  created_at: string;
  approved_at: string | null;
}

export function useMemories() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await api<{ memories: Memory[] }>("/api/memories");
      setMemories(data.memories);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load memories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ memories: Memory[] }>("/api/memories")
      .then((d) => !cancelled && setMemories(d.memories))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Could not load memories."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const fail = (e: unknown) => {
    setError(e instanceof Error ? e.message : "Something went wrong.");
    void reload();
  };

  const add = async (content: string) => {
    const clean = content.trim();
    if (!clean) return;
    try {
      const { memory } = await api<{ memory: Memory }>("/api/memories", {
        method: "POST",
        body: { content: clean },
      });
      setMemories((prev) => [memory, ...prev]);
      setError(null);
    } catch (e) {
      fail(e);
    }
  };

  const approve = async (id: string) => {
    setMemories((prev) => prev.map((m) => (m.id === id ? { ...m, status: "approved" } : m)));
    try {
      await api(`/api/memories/${id}`, { method: "PATCH", body: { approve: true } });
    } catch (e) {
      fail(e);
    }
  };

  /** Reject (pending) or forget (approved). */
  const remove = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    try {
      await api(`/api/memories/${id}`, { method: "DELETE" });
    } catch (e) {
      fail(e);
    }
  };

  return {
    pending: memories.filter((m) => m.status === "pending"),
    approved: memories.filter((m) => m.status === "approved"),
    loading,
    error,
    reload,
    add,
    approve,
    remove,
  };
}
