"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import type { OwnerStatus } from "@/hooks/useOwnerSession";

export function UnlockForm({
  status,
  onUnlock,
}: {
  status: OwnerStatus;
  onUnlock: (password: string) => Promise<string | null>;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === "loading") {
    return <p className="text-xs text-slate-500">Checking access…</p>;
  }
  if (status === "offline") {
    return <p className="text-xs text-red-300">Server unreachable.</p>;
  }
  if (status === "unconfigured") {
    return (
      <p className="max-w-sm text-center text-xs leading-relaxed text-amber-300">
        Voice is locked until the owner passphrase is set. Add{" "}
        <code className="font-mono">JARVIS_PASSWORD</code> (12+ characters) to
        the server environment, then reload.
      </p>
    );
  }

  return (
    <form
      className="flex w-full max-w-sm flex-col items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(await onUnlock(password));
        setBusy(false);
        setPassword("");
      }}
    >
      <div className="flex w-full gap-2">
        <label htmlFor="owner-password" className="sr-only">
          Owner passphrase
        </label>
        <input
          id="owner-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Owner passphrase"
          className="field"
        />
        <button
          type="submit"
          disabled={!password || busy}
          className="btn btn-primary shrink-0"
        >
          <Lock className="h-4 w-4" aria-hidden />
          {busy ? "Checking…" : "Unlock"}
        </button>
      </div>
      {error && (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
