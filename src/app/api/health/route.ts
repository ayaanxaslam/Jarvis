import { connection } from "next/server";
import { isOwnerLockConfigured } from "@/lib/auth/owner";

/**
 * Readiness check used by the dashboard's status panel.
 * Reports only WHETHER each key is set — never the value.
 */
export async function GET() {
  // Read env at request time, not at build time.
  await connection();

  const has = (name: string) => Boolean(process.env[name]?.trim());

  return Response.json(
    {
      ok: true,
      config: {
        openai: has("OPENAI_API_KEY"),
        ownerLock: isOwnerLockConfigured(),
        supabase:
          has("SUPABASE_URL") && has("SUPABASE_ANON_KEY"),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
