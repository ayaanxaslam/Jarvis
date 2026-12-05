import { NextResponse } from "next/server";
import { getOwnerEmail, isOwnerEmail, readJson } from "@/lib/auth/owner";
import { createSupabaseServerClient, getSupabaseConfig } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/security/origin";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!getSupabaseConfig() || !getOwnerEmail()) {
    return NextResponse.json(
      { error: "Login is not configured on the server (Supabase / JARVIS_OWNER_EMAIL)." },
      { status: 503 },
    );
  }

  const limit = rateLimit(`login:${clientIp(request)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  const body = await readJson(request);
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 320) : "";
  const password = typeof body.password === "string" ? body.password.slice(0, 256) : "";
  if (!email || !password) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
  }

  // A valid Supabase account that isn't the owner gets signed straight out.
  if (!isOwnerEmail(data.user.email)) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "This account is not the owner of this JARVIS." },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { authenticated: true, email: data.user.email },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
