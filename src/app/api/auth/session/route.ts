import { getOwnerEmail, isOwnerEmail } from "@/lib/auth/owner";
import { createSupabaseServerClient, getSupabaseConfig } from "@/lib/supabase/server";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const configured = !!getSupabaseConfig() && !!getOwnerEmail();
  if (!configured) {
    return Response.json({ configured: false, authenticated: false }, { headers });
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : null;
  const authenticated = !!data?.claims?.sub && isOwnerEmail(email);

  return Response.json(
    { configured: true, authenticated, email: authenticated ? email : null },
    { headers },
  );
}
