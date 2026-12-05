import "server-only";

import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  getSupabaseConfig,
  type SupabaseServerClient,
} from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/security/origin";

/**
 * Single-owner access control.
 *
 * Layer 1: Supabase Auth — sign-ups are disabled in the Supabase dashboard,
 *          so only accounts the owner created can sign in.
 * Layer 2: JARVIS_OWNER_EMAIL — even a valid Supabase account is refused
 *          unless its email matches. Protects OpenAI credit if sign-ups are
 *          ever switched back on.
 * Layer 3: Row Level Security — every query runs as the user, so data is
 *          scoped to their own rows inside the database.
 */

export function getOwnerEmail(): string | null {
  const email = process.env.JARVIS_OWNER_EMAIL?.trim().toLowerCase();
  return email ? email : null;
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  const owner = getOwnerEmail();
  return !!owner && !!email && email.trim().toLowerCase() === owner;
}

export type OwnerContext = {
  supabase: SupabaseServerClient;
  userId: string;
  email: string;
};

type Result = { ok: true; ctx: OwnerContext } | { ok: false; response: NextResponse };

const fail = (status: number, error: string): Result => ({
  ok: false,
  response: NextResponse.json({ error }, { status }),
});

/**
 * Use at the top of every protected route handler.
 * `mutating: true` also enforces a same-origin request (CSRF protection).
 */
export async function requireOwner(
  request: Request,
  { mutating = false }: { mutating?: boolean } = {},
): Promise<Result> {
  if (mutating && !isSameOrigin(request)) return fail(403, "Forbidden");
  if (!getSupabaseConfig()) return fail(503, "Supabase is not configured on the server.");
  if (!getOwnerEmail()) return fail(503, "JARVIS_OWNER_EMAIL is not set on the server.");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return fail(401, "Please sign in.");

  const email = typeof claims.email === "string" ? claims.email : "";
  if (!isOwnerEmail(email)) return fail(403, "This account is not the owner of this JARVIS.");

  return { ok: true, ctx: { supabase, userId: claims.sub, email } };
}

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parses a JSON body, returning {} if it is missing or invalid. */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Generic database error response that never leaks internals. */
export function dbError(context: string, err: unknown): NextResponse {
  console.error(`[db] ${context}`, err);
  return NextResponse.json({ error: "Database error." }, { status: 500 });
}
