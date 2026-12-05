import { NextResponse } from "next/server";
import { dbError, readJson, requireOwner } from "@/lib/auth/owner";
import { MAX_MEMORY, MEMORY_COLUMNS } from "@/lib/memory/constants";

const MAX_PENDING = 50;

/**
 * JARVIS proposing a memory during a conversation. It is stored as
 * 'pending' and is NOT used as context until the owner approves it.
 */
export async function POST(request: Request) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  const content = typeof body.content === "string" ? body.content.trim().slice(0, MAX_MEMORY) : "";
  if (!content) return NextResponse.json({ error: "Memory text is required." }, { status: 400 });

  // Cap the approval queue so a runaway model can't flood it.
  const { count, error: countError } = await auth.ctx.supabase
    .from("memories")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (countError) return dbError("count pending", countError);
  if ((count ?? 0) >= MAX_PENDING) {
    return NextResponse.json({ error: "Too many memories waiting for approval." }, { status: 429 });
  }

  const { data, error } = await auth.ctx.supabase
    .from("memories")
    .insert({ content, status: "pending", source: "assistant" })
    .select(MEMORY_COLUMNS)
    .single();
  if (error) return dbError("propose memory", error);
  return NextResponse.json({ memory: data }, { status: 201 });
}
