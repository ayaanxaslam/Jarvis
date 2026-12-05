"use client";

import { useCallback, useEffect, useState } from "react";
import { UNAUTHORIZED_EVENT } from "@/lib/api/client";

export type AuthStatus = "loading" | "signedOut" | "signedIn" | "unconfigured" | "offline";

interface SessionResponse {
  configured: boolean;
  authenticated: boolean;
  email?: string | null;
}

async function fetchSession(): Promise<{ status: AuthStatus; email: string | null }> {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    const data = (await res.json()) as SessionResponse;
    if (!data.configured) return { status: "unconfigured", email: null };
    return data.authenticated
      ? { status: "signedIn", email: data.email ?? null }
      : { status: "signedOut", email: null };
  } catch {
    return { status: "offline", email: null };
  }
}

export function useAuth() {
  const [state, setState] = useState<{ status: AuthStatus; email: string | null }>({
    status: "loading",
    email: null,
  });

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchSession().then((s) => {
        if (!cancelled) setState(s);
      });
    void load();
    // Any API call that gets a 401 re-checks the session (e.g. expired login).
    window.addEventListener(UNAUTHORIZED_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(UNAUTHORIZED_EVENT, load);
    };
  }, []);

  /** Returns an error message, or null on success. */
  const signIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; email?: string };
      if (!res.ok) return data.error ?? `Sign-in failed (${res.status})`;
      setState({ status: "signedIn", email: data.email ?? email });
      return null;
    } catch {
      return "Could not reach the server.";
    }
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setState(await fetchSession());
  }, []);

  return { ...state, signIn, signOut };
}
