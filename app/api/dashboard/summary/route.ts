/**
 * Dashboard summary API route.
 */

import { getDashboardSummary } from "@/application/use-cases/dashboard-use-cases";
import { getRequestContext, requireRole } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// Return KPI aggregates for dashboard view.
export async function GET() {
  try {
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager", "Viewer"]);
    return ok(await getDashboardSummary(ctx));
  } catch (error) {
    return fail(error);
  }
}
