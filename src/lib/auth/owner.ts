import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Single-owner lock.
 *
 * JARVIS has one user. Until Supabase login lands (Stage 4), the owner unlocks
 * the app with a passphrase stored in the JARVIS_PASSWORD env var. A signed,
 * HTTP-only cookie then proves "this browser belongs to the owner".
 *
 * The signing key is derived from the passphrase, so changing the passphrase
 * instantly signs out every browser.
 */

export const OWNER_COOKIE = "jarvis_owner";
const SESSION_DAYS = 30;
export const MIN_PASSWORD_LENGTH = 12;

function getPassword(): string | null {
  const pw = process.env.JARVIS_PASSWORD;
  return pw && pw.length >= MIN_PASSWORD_LENGTH ? pw : null;
}

export function isOwnerLockConfigured(): boolean {
  return getPassword() !== null;
}

function signingKey(password: string): Buffer {
  return createHash("sha256").update(`jarvis-session-v1:${password}`).digest();
}

function sign(password: string, payload: string): string {
  return createHmac("sha256", signingKey(password))
    .update(payload)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  // Hash first so lengths always match and timing reveals nothing.
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(candidate: string): boolean {
  const pw = getPassword();
  if (!pw) return false;
  return safeEqual(candidate, pw);
}

export function createOwnerToken(): { value: string; maxAge: number } {
  const pw = getPassword();
  if (!pw) throw new Error("Owner lock is not configured");
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const exp = Math.floor(Date.now() / 1000) + maxAge;
  const payload = `owner.${exp}`;
  return { value: `${exp}.${sign(pw, payload)}`, maxAge };
}

function verifyOwnerToken(token: string | undefined): boolean {
  const pw = getPassword();
  if (!pw || !token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expStr = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const exp = Number(expStr);
  if (!Number.isInteger(exp) || exp < Date.now() / 1000) return false;
  return safeEqual(sig, sign(pw, `owner.${exp}`));
}

/** True when the current request carries a valid owner cookie. */
export async function isOwner(): Promise<boolean> {
  const store = await cookies();
  return verifyOwnerToken(store.get(OWNER_COOKIE)?.value);
}

export const ownerCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
};

/**
 * Rejects cross-site requests to state-changing routes. Browsers always send
 * Origin on POST; it must match the host serving the app.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
