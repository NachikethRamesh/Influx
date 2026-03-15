/**
 * Products API route.
 */

import { createProduct, listCatalog } from "@/application/use-cases/product-use-cases";
import { getRequestContext, requireRole, requireTrustedOrigin } from "@/shared/http/context";
import { createProductSchema } from "@/shared/http/schemas";
import { fail, ok } from "@/shared/http/response";

// Return catalog data used by product management views.
export async function GET() {
  try {
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager", "Viewer"]);
    return ok(await listCatalog(ctx));
  } catch (error) {
    return fail(error);
  }
}

// Create a new product under the active tenant.
export async function POST(request: Request) {
  try {
    requireTrustedOrigin(request);
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager"]);

    // Parse and validate request body before touching application logic.
    const body = await request.json();
    const payload = createProductSchema.parse(body);

    return ok(await createProduct(ctx, payload), 201);
  } catch (error) {
    return fail(error);
  }
}
