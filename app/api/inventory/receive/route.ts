/**
 * Inventory receive mutation API route.
 */

import { ensureIdempotency } from "@/application/use-cases/idempotency-use-cases";
import { receiveInventory } from "@/application/use-cases/inventory-use-cases";
import { getRequestContext, requireRole, requireTrustedOrigin } from "@/shared/http/context";
import { receiveInventorySchema } from "@/shared/http/schemas";
import { fail, ok } from "@/shared/http/response";

// Receive stock into inventory batches.
export async function POST(request: Request) {
  try {
    requireTrustedOrigin(request);
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager"]);

    // Enforce idempotency to protect against client retries.
    await ensureIdempotency(ctx);

    // Validate payload and persist inventory receive event.
    const payload = receiveInventorySchema.parse(await request.json());
    const batch = await receiveInventory(ctx, payload);
    return ok(batch, 201);
  } catch (error) {
    return fail(error);
  }
}
