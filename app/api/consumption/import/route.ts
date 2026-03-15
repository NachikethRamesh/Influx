/**
 * Consumption CSV import API route.
 */

import { ensureIdempotency } from "@/application/use-cases/idempotency-use-cases";
import { importConsumptionCsv } from "@/application/use-cases/consumption-use-cases";
import { getRequestContext, requireRole, requireTrustedOrigin } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// Import CSV consumption events and return row-level processing summary.
export async function POST(request: Request) {
  try {
    requireTrustedOrigin(request);
    const ctx = await getRequestContext();
    requireRole(ctx, ["Admin", "Inventory Manager"]);

    // Require idempotency key to prevent accidental duplicate imports.
    await ensureIdempotency(ctx);

    // Parse JSON payload and process embedded csvText content.
    const body = (await request.json()) as { csvText?: string };
    const csvText = body.csvText ?? "";
    return ok(await importConsumptionCsv(ctx, csvText), 201);
  } catch (error) {
    return fail(error);
  }
}
