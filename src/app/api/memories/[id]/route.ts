import { NextResponse } from "next/server";
import { UUID_RE, dbError, readJson, requireOwner } from "@/lib/auth/owner";
import { MAX_MEMORY, MEMORY_COLUMNS } from "@/lib/memory/constants";

/** Approve a pending memory, or edit its text. Body: { approve?: true, content?: string } */
export async function PATCH(request: Request, ctx: RouteContext<"/api/memories/[id]">) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const body = await readJson(request);
  const patch: Record<string, unknown> = {};
  if (body.approve === true) {
    patch.status = "approved";
    patch.approved_at = new Date().toISOString();
  }
  if (typeof body.content === "string" && body.content.trim()) {
    patch.content = body.content.trim().slice(0, MAX_MEMORY);
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const { data, error } = await auth.ctx.supabase
    .from("memories")
    .update(patch)
    .eq("id", id)
    .select(MEMORY_COLUMNS)
    .maybeSingle();
  if (error) return dbError("update memory", error);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ memory: data });
}

/** Reject a pending memory or forget an approved one. */
export async function DELETE(request: Request, ctx: RouteContext<"/api/memories/[id]">) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const { error, count } = await auth.ctx.supabase
    .from("memories")
    .delete({ count: "exact" })
    .eq("id", id);
  if (error) return dbError("delete memory", error);
  if (!count) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
