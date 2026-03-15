/**
 * Purchase order listing route.
 */

import { listPurchaseOrders } from "@/application/use-cases/purchase-order-use-cases";
import { getRequestContext, requireRole } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// Return purchase order queue with latest-first ordering.
export async function GET() {
  try {
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager", "Viewer"]);
    return ok({ purchaseOrders: await listPurchaseOrders(ctx) });
  } catch (error) {
    return fail(error);
  }
}
