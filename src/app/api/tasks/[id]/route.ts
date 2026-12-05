import { NextResponse } from "next/server";
import { UUID_RE, dbError, readJson, requireOwner } from "@/lib/auth/owner";

const COLUMNS = "id, title, done, created_at, completed_at";

export async function PATCH(request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const body = await readJson(request);
  const patch: Record<string, unknown> = {};
  if (typeof body.done === "boolean") {
    patch.done = body.done;
    patch.completed_at = body.done ? new Date().toISOString() : null;
  }
  if (typeof body.title === "string" && body.title.trim()) {
    patch.title = body.title.trim().slice(0, 200);
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const { data, error } = await auth.ctx.supabase
    .from("tasks")
    .update(patch)
    .eq("id", id)
    .select(COLUMNS)
    .maybeSingle();
  if (error) return dbError("update task", error);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ task: data });
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });

  const { error, count } = await auth.ctx.supabase
    .from("tasks")
    .delete({ count: "exact" })
    .eq("id", id);
  if (error) return dbError("delete task", error);
  if (!count) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
