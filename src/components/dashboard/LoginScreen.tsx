"use client";

import { useState } from "react";
import { LogIn } from "lucide-react";
import type { AuthStatus } from "@/hooks/useAuth";

export function LoginScreen({
  status,
  onSignIn,
}: {
  status: AuthStatus;
  onSignIn: (email: string, password: string) => Promise<string | null>;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="glass hud-corners w-full max-w-sm animate-fade-up p-6">
        <div className="mb-6 flex items-center gap-3">
          <div
            className="grid h-10 w-10 place-items-center rounded-full border border-cyan-300/40 shadow-[0_0_24px_-4px_rgba(34,211,238,0.7)]"
            aria-hidden
          >
            <div className="h-3 w-3 rounded-full bg-cyan-300 shadow-[0_0_14px_2px_rgba(34,211,238,0.9)]" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold tracking-[0.35em] text-cyan-50">
              J.A.R.V.I.S.
            </h1>
            <p className="text-[11px] tracking-wide text-slate-400">Owner sign-in</p>
          </div>
        </div>

        {status === "loading" && <p className="text-sm text-slate-400">Checking session…</p>}

        {status === "offline" && (
          <p className="text-sm text-red-300">Can&apos;t reach the server. Check your connection and reload.</p>
        )}

        {status === "unconfigured" && (
          <p className="text-sm leading-relaxed text-amber-300">
            Sign-in isn&apos;t configured yet. Set <code className="font-mono">SUPABASE_URL</code>,{" "}
            <code className="font-mono">SUPABASE_ANON_KEY</code> and{" "}
            <code className="font-mono">JARVIS_OWNER_EMAIL</code> on the server, then reload.
          </p>
        )}

        {status === "signedOut" && (
          <form
            className="flex flex-col gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError(await onSignIn(email, password));
              setBusy(false);
              setPassword("");
            }}
          >
            <label className="flex flex-col gap-1.5 text-xs text-slate-300">
              Email
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs text-slate-300">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field"
              />
            </label>
            <button type="submit" disabled={busy} className="btn btn-primary mt-1">
              <LogIn className="h-4 w-4" aria-hidden />
              {busy ? "Signing in…" : "Sign in"}
            </button>
            {error && (
              <p className="text-xs text-red-300" role="alert">
                {error}
              </p>
            )}
            <p className="text-[11px] leading-relaxed text-slate-500">
              Use the account created in your Supabase project. New sign-ups are disabled.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
