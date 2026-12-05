import { NextResponse } from "next/server";
import { UUID_RE, dbError, readJson, requireOwner } from "@/lib/auth/owner";

const MAX_CONTENT = 20_000;

/** Appends one transcript line. Body: { role, content, position } */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/conversations/[id]/messages">,
) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const body = await readJson(request);
  const role = body.role === "user" || body.role === "assistant" ? body.role : null;
  const content = typeof body.content === "string" ? body.content.trim().slice(0, MAX_CONTENT) : "";
  const position =
    typeof body.position === "number" && Number.isInteger(body.position) && body.position >= 0
      ? Math.min(body.position, 1_000_000)
      : 0;
  if (!role || !content) {
    return NextResponse.json({ error: "role and content are required." }, { status: 400 });
  }

  // RLS also refuses inserts into a conversation the user doesn't own.
  const { data, error } = await auth.ctx.supabase
    .from("messages")
    .insert({ conversation_id: id, role, content, position })
    .select("id")
    .single();
  if (error) return dbError("append message", error);

  // Title the conversation from the first thing the user said.
  if (role === "user") {
    await auth.ctx.supabase
      .from("conversations")
      .update({ title: content.slice(0, 80) })
      .eq("id", id)
      .is("title", null);
  }
  return NextResponse.json({ message: data }, { status: 201 });
}
