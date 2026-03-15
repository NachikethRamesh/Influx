/**
 * Inventory summary API route.
 */

import { getInventorySnapshot } from "@/application/use-cases/inventory-use-cases";
import { getRequestContext, requireRole } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// Return stock summary grouped by product.
export async function GET() {
  try {
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager", "Viewer"]);
    return ok(await getInventorySnapshot(ctx));
  } catch (error) {
    return fail(error);
  }
}
