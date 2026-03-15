/**
 * Recommendation approval route.
 */

import { ensureIdempotency } from "@/application/use-cases/idempotency-use-cases";
import { createPurchaseOrdersFromRecommendations } from "@/application/use-cases/purchase-order-use-cases";
import { approveRecommendation } from "@/application/use-cases/replenishment-use-cases";
import { getRequestContext, requireRole, requireTrustedOrigin } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// Approve held recommendation by id.
export async function POST(
  request: Request,
  context: {
    params: Promise<{ id: string }>;
  },
) {
  try {
    requireTrustedOrigin(request);
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager"]);
    await ensureIdempotency(ctx);

    // Resolve route param and process approval transition.
    const { id } = await context.params;
    const recommendation = await approveRecommendation(ctx, id);
    const createdOrders = await createPurchaseOrdersFromRecommendations(ctx);
    return ok(
      {
        recommendation,
        purchaseOrdersCreated: createdOrders.length,
      },
      201,
    );
  } catch (error) {
    return fail(error);
  }
}
