import { connection } from "next/server";
import { CURRENT_STAGE } from "@/lib/config/roadmap";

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
      stage: CURRENT_STAGE,
      config: {
        openai: has("OPENAI_API_KEY"),
        supabase:
          has("NEXT_PUBLIC_SUPABASE_URL") &&
          has("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
