/**
 * Urgent low-stock replenishment cron endpoint.
 */

import { runUrgentLowStockJob } from "@/application/use-cases/job-use-cases";
import { requireCronAuthorization } from "@/shared/http/cron";
import { fail, ok } from "@/shared/http/response";

// Execute urgent low-stock run for target tenant.
export async function POST(request: Request) {
  try {
    requireCronAuthorization(request);
    const tenantId = request.headers.get("x-tenant-id") ?? undefined;
    return ok(await runUrgentLowStockJob(tenantId), 201);
  } catch (error) {
    return fail(error);
  }
}

// Support Vercel cron default GET invocation mode.
export async function GET(request: Request) {
  return POST(request);
}
