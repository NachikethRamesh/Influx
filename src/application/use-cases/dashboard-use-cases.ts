/**
 * Dashboard aggregate use-cases.
 */

import { getInventoryRepository } from "@/infrastructure/repositories/repository-factory";
import type { RequestContext } from "@/shared/types";

// Return KPI summary for dashboard cards.
export async function getDashboardSummary(ctx: RequestContext): Promise<{
  productCount: number;
  totalUnitsOnHand: number;
  openRecommendations: number;
  openPurchaseOrders: number;
  activeAlerts: number;
}> {
  const repository = getInventoryRepository();
  const products = await repository.listProducts(ctx.tenantId);
  const recommendations = await repository.listRecommendations(ctx.tenantId);
  const orders = await repository.listPurchaseOrders(ctx.tenantId);
  const alerts = await repository.listAlerts(ctx.tenantId);

  // Aggregate total inventory by summing all batch quantities.
  const inventoryTotals = await Promise.all(products.map(async (product) => {
    const productStock = (await repository
      .listBatchesByProduct(ctx.tenantId, product.id))
      .reduce((batchSum, batch) => batchSum + batch.quantityRemaining, 0);
    return productStock;
  }));
  const totalUnitsOnHand = inventoryTotals.reduce((sum, amount) => sum + amount, 0);

  return {
    productCount: products.length,
    totalUnitsOnHand,
    openRecommendations: recommendations.filter((item) => item.status === "PENDING" || item.status === "HELD")
      .length,
    openPurchaseOrders: orders.filter((item) => item.status !== "SENT" && item.status !== "CLOSED").length,
    activeAlerts: alerts.filter((item) => !item.isResolved).length,
  };
}
