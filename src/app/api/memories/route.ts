import { NextResponse } from "next/server";
import { dbError, readJson, requireOwner } from "@/lib/auth/owner";
import { MAX_MEMORY, MEMORY_COLUMNS } from "@/lib/memory/constants";

export async function GET(request: Request) {
  const auth = await requireOwner(request);
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.ctx.supabase
    .from("memories")
    .select(MEMORY_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return dbError("list memories", error);
  return NextResponse.json({ memories: data });
}

/** The owner adding a memory themself — approved immediately. */
export async function POST(request: Request) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  const content = typeof body.content === "string" ? body.content.trim().slice(0, MAX_MEMORY) : "";
  if (!content) return NextResponse.json({ error: "Memory text is required." }, { status: 400 });

  const { data, error } = await auth.ctx.supabase
    .from("memories")
    .insert({ content, status: "approved", source: "user", approved_at: new Date().toISOString() })
    .select(MEMORY_COLUMNS)
    .single();
  if (error) return dbError("create memory", error);
  return NextResponse.json({ memory: data }, { status: 201 });
}
