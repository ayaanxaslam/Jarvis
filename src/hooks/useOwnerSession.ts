"use client";

import { useCallback, useEffect, useState } from "react";

export type OwnerStatus = "loading" | "locked" | "unlocked" | "unconfigured" | "offline";

async function fetchStatus(): Promise<OwnerStatus> {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    const data = (await res.json()) as { authenticated: boolean; configured: boolean };
    return !data.configured ? "unconfigured" : data.authenticated ? "unlocked" : "locked";
  } catch {
    return "offline";
  }
}

export function useOwnerSession() {
  const [status, setStatus] = useState<OwnerStatus>("loading");

  const refresh = useCallback(
    () =>
      fetchStatus().then(setStatus),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetchStatus().then((s) => {
      if (!cancelled) setStatus(s);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Returns an error message, or null on success. */
  const unlock = useCallback(async (password: string): Promise<string | null> => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        setStatus("unlocked");
        return null;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      return data.error ?? `Unlock failed (${res.status})`;
    } catch {
      return "Could not reach the server.";
    }
  }, []);

  const lock = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    await refresh();
  }, [refresh]);

  return { status, unlock, lock };
}
