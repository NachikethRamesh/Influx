/**
 * Auth context introspection route.
 */

import { getRequestContext } from "@/shared/http/context";
import { fail, ok } from "@/shared/http/response";

// Return resolved request identity context.
export async function GET() {
  try {
    const ctx = await getRequestContext();
    return ok({
      tenantId: ctx.tenantId,
      userId: ctx.userId ?? null,
      role: ctx.role,
    });
  } catch (error) {
    return fail(error);
  }
}
