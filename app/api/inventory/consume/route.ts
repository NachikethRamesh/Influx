/**
 * Inventory consume mutation API route.
 */

import { ensureIdempotency } from "@/application/use-cases/idempotency-use-cases";
import { consumeInventory } from "@/application/use-cases/inventory-use-cases";
import { getRequestContext, requireRole, requireTrustedOrigin } from "@/shared/http/context";
import { consumeInventorySchema } from "@/shared/http/schemas";
import { fail, ok } from "@/shared/http/response";

// Consume stock with expiry and quantity policy enforcement.
export async function POST(request: Request) {
  try {
    requireTrustedOrigin(request);
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager"]);

    // Capture and reserve idempotency key before mutation processing.
    const idempotencyKey = await ensureIdempotency(ctx);

    // Validate request payload and execute consumption use-case.
    const payload = consumeInventorySchema.parse(await request.json());
    const result = await consumeInventory(ctx, {
      ...payload,
      idempotencyKey,
    });
    return ok(result, 201);
  } catch (error) {
    return fail(error);
  }
}
