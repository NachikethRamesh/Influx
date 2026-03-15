/**
 * Scheduled job orchestration use-cases.
 */

import { createPurchaseOrdersFromRecommendations, listPurchaseOrders, sendPurchaseOrder } from "@/application/use-cases/purchase-order-use-cases";
import { runReplenishment } from "@/application/use-cases/replenishment-use-cases";
import { DEFAULT_TENANT_ID } from "@/shared/constants";
import type { RequestContext } from "@/shared/types";

// Run daily replenishment pipeline for the target tenant.
export async function runDailyReplenishmentJob(tenantId = DEFAULT_TENANT_ID) {
  const ctx: RequestContext = {
    tenantId,
    role: "Admin",
  };

  const run = await runReplenishment(ctx);
  const orders = await createPurchaseOrdersFromRecommendations(ctx);
  return {
    recommendationsCreated: run.created.length,
    purchaseOrdersCreated: orders.length,
  };
}

// Run urgent replenishment check using same deterministic engine.
export async function runUrgentLowStockJob(tenantId = DEFAULT_TENANT_ID) {
  return runDailyReplenishmentJob(tenantId);
}

// Retry sending approved purchase orders that are not yet sent.
export async function retryPendingPurchaseOrderDispatch(tenantId = DEFAULT_TENANT_ID) {
  const ctx: RequestContext = {
    tenantId,
    role: "Admin",
  };

  const orders = await listPurchaseOrders(ctx);
  let sentCount = 0;
  const failures: Array<{ orderId: string; message: string }> = [];

  // Retry dispatch for orders in approved or draft state.
  for (const order of orders) {
    if (order.status !== "APPROVED" && order.status !== "DRAFT") {
      continue;
    }

    try {
      await sendPurchaseOrder(ctx, order.id);
      sentCount += 1;
    } catch (error) {
      failures.push({
        orderId: order.id,
        message: error instanceof Error ? error.message : "Unknown dispatch retry error.",
      });
    }
  }

  return {
    sentCount,
    failures,
  };
}
