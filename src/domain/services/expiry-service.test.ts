/**
 * Tests for expiry-aware consumption logic.
 */

import { describe, expect, it } from "vitest";
import { ensureConsumableStock, isNearExpiry } from "@/domain/services/expiry-service";
import type { InventoryBatch } from "@/shared/types";

// Build batch fixture with variable expiry and quantity properties.
function createBatch(partial: Partial<InventoryBatch>): InventoryBatch {
  return {
    id: partial.id ?? "bat_1",
    tenantId: "tenant-demo",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    productId: "prd_1",
    quantityRemaining: partial.quantityRemaining ?? 10,
    unitCost: 1,
    receivedAt: new Date().toISOString(),
    expiryDate: partial.expiryDate,
  };
}

describe("expiry-service", () => {
  it("selects non-expired batches for consumption", () => {
    const validFuture = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
    const expiredPast = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();
    const selected = ensureConsumableStock(
      [
        createBatch({ id: "a", quantityRemaining: 5, expiryDate: expiredPast }),
        createBatch({ id: "b", quantityRemaining: 8, expiryDate: validFuture }),
      ],
      4,
    );
    expect(selected.map((item) => item.id)).toEqual(["b"]);
  });

  it("flags near-expiry dates", () => {
    const closeDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 3).toISOString();
    expect(isNearExpiry(closeDate)).toBe(true);
  });
});
