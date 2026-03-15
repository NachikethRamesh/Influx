/**
 * Alert query use-cases.
 */

import { getInventoryRepository } from "@/infrastructure/repositories/repository-factory";
import type { Alert, RequestContext } from "@/shared/types";

// Return alert stream used by alert center page.
export async function listAlerts(ctx: RequestContext): Promise<Alert[]> {
  const repository = getInventoryRepository();
  return repository.listAlerts(ctx.tenantId);
}
