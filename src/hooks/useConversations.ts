"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api/client";

export interface ConversationSummary {
  id: string;
  title: string | null;
  source: "voice" | "text";
  created_at: string;
  updated_at: string;
}

export interface SavedMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  position: number;
  created_at: string;
}

export function useConversations() {
  const [list, setList] = useState<ConversationSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [openMessages, setOpenMessages] = useState<SavedMessage[] | null>(null);

  const reload = useCallback(async () => {
    try {
      const d = await api<{ conversations: ConversationSummary[] }>("/api/conversations");
      setList(d.conversations);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load history.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ conversations: ConversationSummary[] }>("/api/conversations")
      .then((d) => !cancelled && setList(d.conversations))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Could not load history."));
    return () => {
      cancelled = true;
    };
  }, []);

  const open = async (id: string) => {
    setOpenId(id);
    setOpenMessages(null);
    try {
      const d = await api<{ conversation: { messages: SavedMessage[] } }>(`/api/conversations/${id}`);
      setOpenMessages(d.conversation.messages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open conversation.");
      setOpenId(null);
    }
  };

  const close = () => {
    setOpenId(null);
    setOpenMessages(null);
  };

  const remove = async (id: string) => {
    setList((prev) => prev.filter((c) => c.id !== id));
    if (openId === id) close();
    try {
      await api(`/api/conversations/${id}`, { method: "DELETE" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete.");
      void reload();
    }
  };

  return { list, error, reload, openId, openMessages, open, close, remove };
}
