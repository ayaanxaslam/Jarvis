import { NextResponse } from "next/server";
import { OWNER_COOKIE, isSameOrigin, ownerCookieOptions } from "@/lib/auth/owner";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(OWNER_COOKIE, "", { ...ownerCookieOptions, maxAge: 0 });
  return res;
}
