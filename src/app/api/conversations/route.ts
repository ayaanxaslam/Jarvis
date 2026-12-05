import { NextResponse } from "next/server";
import { dbError, readJson, requireOwner } from "@/lib/auth/owner";

const COLUMNS = "id, title, source, created_at, updated_at";

export async function GET(request: Request) {
  const auth = await requireOwner(request);
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.ctx.supabase
    .from("conversations")
    .select(COLUMNS)
    .order("updated_at", { ascending: false })
    .limit(30);
  if (error) return dbError("list conversations", error);
  return NextResponse.json({ conversations: data });
}

/** Starts a new conversation. Body: { source?: "voice" | "text" } */
export async function POST(request: Request) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  const source = body.source === "text" ? "text" : "voice";

  const { data, error } = await auth.ctx.supabase
    .from("conversations")
    .insert({ source })
    .select(COLUMNS)
    .single();
  if (error) return dbError("create conversation", error);
  return NextResponse.json({ conversation: data }, { status: 201 });
}
