import { NextResponse } from "next/server";
import { dbError, readJson, requireOwner } from "@/lib/auth/owner";

const COLUMNS = "id, title, done, created_at, completed_at";
const MAX_TITLE = 200;
const MAX_IMPORT = 200;

export async function GET(request: Request) {
  const auth = await requireOwner(request);
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.ctx.supabase
    .from("tasks")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) return dbError("list tasks", error);
  return NextResponse.json({ tasks: data });
}

/**
 * Body: { title } to add one task, or { tasks: [{ title, done }] } to import
 * tasks that were saved in this browser before Stage 4.
 */
export async function POST(request: Request) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  const body = await readJson(request);

  const clean = (v: unknown) =>
    typeof v === "string" ? v.trim().slice(0, MAX_TITLE) : "";

  let rows: { title: string; done: boolean; completed_at: string | null }[];
  if (Array.isArray(body.tasks)) {
    rows = body.tasks
      .slice(0, MAX_IMPORT)
      .map((t) => {
        const o = (t ?? {}) as { title?: unknown; done?: unknown };
        const done = o.done === true;
        return { title: clean(o.title), done, completed_at: done ? new Date().toISOString() : null };
      })
      .filter((t) => t.title);
  } else {
    const title = clean(body.title);
    rows = title ? [{ title, done: false, completed_at: null }] : [];
  }
  if (rows.length === 0) {
    return NextResponse.json({ error: "Task title is required." }, { status: 400 });
  }

  const { data, error } = await auth.ctx.supabase.from("tasks").insert(rows).select(COLUMNS);
  if (error) return dbError("create task", error);
  return NextResponse.json({ tasks: data }, { status: 201 });
}

/** DELETE /api/tasks?completed=true clears all completed tasks. */
export async function DELETE(request: Request) {
  const auth = await requireOwner(request, { mutating: true });
  if (!auth.ok) return auth.response;
  if (new URL(request.url).searchParams.get("completed") !== "true") {
    return NextResponse.json({ error: "Only ?completed=true is supported." }, { status: 400 });
  }
  const { error } = await auth.ctx.supabase.from("tasks").delete().eq("done", true);
  if (error) return dbError("clear completed", error);
  return NextResponse.json({ ok: true });
}
