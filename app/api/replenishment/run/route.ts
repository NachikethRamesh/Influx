/**
 * Replenishment run route.
 */

import { createPurchaseOrdersFromRecommendations } from "@/application/use-cases/purchase-order-use-cases";
import { ensureIdempotency } from "@/application/use-cases/idempotency-use-cases";
import { runReplenishment } from "@/application/use-cases/replenishment-use-cases";
import { getRequestContext, requireRole, requireTrustedOrigin } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// Run deterministic replenishment and auto-create purchase order drafts.
export async function POST(request: Request) {
  try {
    requireTrustedOrigin(request);
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager"]);

    // Require idempotency key to avoid duplicate run execution.
    await ensureIdempotency(ctx);

    // Execute recommendation run and generate downstream orders.
    const runResult = await runReplenishment(ctx);
    const generatedOrders = await createPurchaseOrdersFromRecommendations(ctx);

    return ok(
      {
        recommendationsCreated: runResult.created.length,
        purchaseOrdersCreated: generatedOrders.length,
        recommendations: runResult.created,
      },
      201,
    );
  } catch (error) {
    return fail(error);
  }
}
