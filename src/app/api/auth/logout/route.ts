import { NextResponse } from "next/server";
import { createSupabaseServerClient, getSupabaseConfig } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (getSupabaseConfig()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  return NextResponse.json(
    { authenticated: false },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
