import { getCurrentUser } from "@/lib/auth";
import { getAuditLog } from "@/lib/data";
import { forbidden, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  if (user.role !== "admin") return forbidden("Audit history is restricted to administrators.");

  const limitRaw = Number(new URL(request.url).searchParams.get("limit"));
  const limit = Number.isFinite(limitRaw) ? Math.min(500, Math.max(1, Math.round(limitRaw))) : 200;

  return ok({ entries: getAuditLog(limit) });
}
