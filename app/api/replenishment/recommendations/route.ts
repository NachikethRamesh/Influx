/**
 * Replenishment recommendation query route.
 */

import { listRecommendations } from "@/application/use-cases/replenishment-use-cases";
import { getRequestContext, requireRole } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// List recommendation queue for approval and monitoring.
export async function GET() {
  try {
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager", "Viewer"]);
    return ok({ recommendations: await listRecommendations(ctx) });
  } catch (error) {
    return fail(error);
  }
}
