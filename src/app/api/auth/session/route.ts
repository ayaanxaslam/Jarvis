import { isOwner, isOwnerLockConfigured } from "@/lib/auth/owner";

export async function GET() {
  // isOwner() reads cookies, which makes this route dynamic.
  const authenticated = await isOwner();
  return Response.json(
    { authenticated, configured: isOwnerLockConfigured() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
