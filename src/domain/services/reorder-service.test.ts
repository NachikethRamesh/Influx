/**
 * Tests for deterministic reorder computations.
 */

import { describe, expect, it } from "vitest";
import { computeReorderRecommendation } from "@/domain/services/reorder-service";
import type { Product } from "@/shared/types";

// Build reusable product fixture for recommendation tests.
const baseProduct: Product = {
  id: "prd_1",
  tenantId: "tenant-demo",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  sku: "SKU-1",
  name: "Sample Item",
  description: "",
  unit: "unit",
  price: 10,
  supplierId: "sup_1",
  safetyStock: 10,
  reorderPoint: 20,
  maxOrderQuantity: 100,
  budgetCapPerOrder: 500,
};

describe("computeReorderRecommendation", () => {
  it("returns low/zero recommendation when stock is sufficient", () => {
    const result = computeReorderRecommendation({
      product: baseProduct,
      currentStock: 200,
      avgDailyConsumption: 2,
    });

    expect(result.recommendedQuantity).toBe(0);
    expect(result.requiresApproval).toBe(false);
  });

  it("applies quantity cap and hold checks", () => {
    const result = computeReorderRecommendation({
      product: {
        ...baseProduct,
        maxOrderQuantity: 30,
        budgetCapPerOrder: 200,
      },
      currentStock: 0,
      avgDailyConsumption: 25,
    });

    expect(result.recommendedQuantity).toBe(30);
    expect(result.policyChecks).toContain("QUANTITY_CAP_APPLIED");
    expect(result.riskLevel).toBe("HIGH");
  });
});
