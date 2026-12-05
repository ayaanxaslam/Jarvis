import "server-only";

/**
 * Rejects cross-site requests to state-changing routes. Browsers always send
 * Origin on POST/PATCH/DELETE; it must match the host serving the app.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
