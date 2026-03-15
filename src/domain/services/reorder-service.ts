/**
 * Deterministic reorder engine.
 * This module is intentionally pure to keep recommendation math testable.
 */

import { DEFAULT_REORDER_POINT, DEFAULT_SAFETY_STOCK } from "@/shared/constants";
import type { Product } from "@/shared/types";

// Define deterministic reorder output consumed by application workflows.
export interface ReorderComputation {
  recommendedQuantity: number;
  estimatedCost: number;
  demandRate: number;
  reasonCodes: string[];
  policyChecks: string[];
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  requiresApproval: boolean;
}

// Compute reorder recommendation from inventory and recent demand.
export function computeReorderRecommendation(params: {
  product: Product;
  currentStock: number;
  avgDailyConsumption: number;
}): ReorderComputation {
  const { product, currentStock, avgDailyConsumption } = params;

  // Resolve policy values with safe defaults for incomplete product setup.
  const reorderPoint = product.reorderPoint || DEFAULT_REORDER_POINT;
  const safetyStock = product.safetyStock || DEFAULT_SAFETY_STOCK;

  // Calculate demand over supplier lead time plus safety buffer.
  const leadTimeDemand = avgDailyConsumption * 7;
  const targetLevel = Math.ceil(leadTimeDemand + safetyStock);
  const rawNeeded = Math.max(0, targetLevel - currentStock);

  const reasonCodes: string[] = [];
  const policyChecks: string[] = [];

  // Flag low stock condition as an explicit recommendation reason.
  if (currentStock <= reorderPoint) {
    reasonCodes.push("LOW_STOCK_AT_OR_BELOW_REORDER_POINT");
  }

  // Flag trend pressure when demand rate is materially high.
  if (avgDailyConsumption > 10) {
    reasonCodes.push("ELEVATED_DEMAND_RATE");
  }

  // Apply hard quantity cap to contain extreme recommendation outputs.
  let cappedQuantity = rawNeeded;
  if (rawNeeded > product.maxOrderQuantity) {
    cappedQuantity = product.maxOrderQuantity;
    policyChecks.push("QUANTITY_CAP_APPLIED");
  }

  // Compute cost estimate after quantity capping.
  const estimatedCost = cappedQuantity * product.price;

  // Apply budget cap and hold recommendation if spend is too high.
  let requiresApproval = false;
  if (estimatedCost > product.budgetCapPerOrder) {
    requiresApproval = true;
    policyChecks.push("BUDGET_CAP_EXCEEDED_HOLD");
  } else {
    policyChecks.push("BUDGET_CAP_OK");
  }

  // Flag anomaly hold for unusually large orders relative to daily demand.
  const anomalyThreshold = Math.max(50, avgDailyConsumption * 10);
  if (cappedQuantity > anomalyThreshold) {
    requiresApproval = true;
    policyChecks.push("ANOMALY_HOLD_TRIGGERED");
  } else {
    policyChecks.push("ANOMALY_CHECK_OK");
  }

  // Determine risk level based on holds and pressure indicators.
  const riskLevel: "LOW" | "MEDIUM" | "HIGH" = requiresApproval
    ? "HIGH"
    : currentStock <= reorderPoint
      ? "MEDIUM"
      : "LOW";

  return {
    recommendedQuantity: cappedQuantity,
    estimatedCost,
    demandRate: avgDailyConsumption,
    reasonCodes: reasonCodes.length > 0 ? reasonCodes : ["STOCK_MONITORING"],
    policyChecks,
    riskLevel,
    requiresApproval,
  };
}
