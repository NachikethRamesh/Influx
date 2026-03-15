/**
 * Tests for idempotency guard behavior.
 */

import { describe, expect, it } from "vitest";
import { ensureIdempotency } from "@/application/use-cases/idempotency-use-cases";
import { IdempotencyConflictError } from "@/domain/errors";
import type { RequestContext } from "@/shared/types";

describe("ensureIdempotency", () => {
  it("accepts first key usage and rejects duplicate usage", async () => {
    const context: RequestContext = {
      tenantId: "tenant-demo",
      role: "Admin",
      idempotencyKey: `test-key-${Date.now()}`,
    };

    const first = await ensureIdempotency(context);
    expect(first).toBe(context.idempotencyKey);

    await expect(ensureIdempotency(context)).rejects.toBeInstanceOf(IdempotencyConflictError);
  });
});
