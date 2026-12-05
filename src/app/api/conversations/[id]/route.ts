import { NextResponse } from "next/server";
import { UUID_RE, dbError, requireOwner } from "@/lib/auth/owner";

/** One conversation with its messages, in spoken order. */
export async function GET(request: Request, ctx: RouteContext<"/api/conversations/[id]">) {
  const auth = await requireOwner(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const { data, error } = await auth.ctx.supabase
    .from("conversations")
    .select("id, title, source, created_at, updated_at, messages(id, role, content, position, created_at)")
    .eq("id", id)
    .order("position", { referencedTable: "messages", ascending: true })
    .order("created_at", { referencedTable: "messages", ascending: true })
    .maybeSingle();
  if (error) return dbError("get conversation", error);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ conversation: data });
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/conversations/[id]">) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const { error, count } = await auth.ctx.supabase
    .from("conversations")
    .delete({ count: "exact" })
    .eq("id", id);
  if (error) return dbError("delete conversation", error);
  if (!count) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
