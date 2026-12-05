import { NextResponse } from "next/server";
import {
  OWNER_COOKIE,
  checkPassword,
  createOwnerToken,
  isOwnerLockConfigured,
  isSameOrigin,
  ownerCookieOptions,
} from "@/lib/auth/owner";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isOwnerLockConfigured()) {
    return NextResponse.json(
      { error: "JARVIS_PASSWORD is not set on the server (min 12 characters)." },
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

  let password = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body.password === "string") password = body.password.slice(0, 256);
  } catch {
    // fall through with empty password
  }

  if (!checkPassword(password)) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: "Incorrect passphrase." }, { status: 401 });
  }

  const token = createOwnerToken();
  const res = NextResponse.json({ authenticated: true });
  res.cookies.set(OWNER_COOKIE, token.value, {
    ...ownerCookieOptions,
    maxAge: token.maxAge,
  });
  return res;
}
