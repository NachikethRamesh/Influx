/**
 * Purchase order send route.
 */

import { ensureIdempotency } from "@/application/use-cases/idempotency-use-cases";
import { sendPurchaseOrder } from "@/application/use-cases/purchase-order-use-cases";
import { getRequestContext, requireRole, requireTrustedOrigin } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// Mark purchase order as sent through supplier email channel.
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

    // Resolve route param and execute send transition.
    const { id } = await context.params;
    return ok(await sendPurchaseOrder(ctx, id), 201);
  } catch (error) {
    return fail(error);
  }
}
