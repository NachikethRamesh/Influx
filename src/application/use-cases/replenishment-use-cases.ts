/**
 * Replenishment and recommendation queue use-cases.
 */

import { computeReorderRecommendation } from "@/domain/services/reorder-service";
import { NotFoundError } from "@/domain/errors";
import { generateRecommendationExplanation } from "@/application/services/recommendation-explainer";
import { getInventoryRepository } from "@/infrastructure/repositories/repository-factory";
import type { OrderRecommendation, RequestContext } from "@/shared/types";

// List current recommendation queue for operator review.
export async function listRecommendations(ctx: RequestContext): Promise<OrderRecommendation[]> {
  const repository = getInventoryRepository();
  return repository.listRecommendations(ctx.tenantId);
}

// Execute deterministic recommendation run across all tenant products.
export async function runReplenishment(ctx: RequestContext): Promise<{
  created: OrderRecommendation[];
}> {
  const repository = getInventoryRepository();
  const products = await repository.listProducts(ctx.tenantId);
  const created: OrderRecommendation[] = [];

  // Compute recommendation for each product with observable demand history.
  for (const product of products) {
    const stock = (await repository
      .listBatchesByProduct(ctx.tenantId, product.id))
      .reduce((sum, batch) => sum + batch.quantityRemaining, 0);

    const events = await repository.listConsumptionByProduct(ctx.tenantId, product.id);

    // Estimate daily demand from 30-day trailing window.
    const demandQuantity = events.reduce((sum, event) => sum + event.quantity, 0);
    const avgDailyConsumption = demandQuantity / 30;

    const computed = computeReorderRecommendation({
      product,
      currentStock: stock,
      avgDailyConsumption,
    });

    // Skip recommendation creation for zero-quantity outputs.
    if (computed.recommendedQuantity <= 0) {
      continue;
    }

    // Build human-readable explanation using LLM or deterministic fallback.
    const explanation = await generateRecommendationExplanation({
      product,
      currentStock: stock,
      demandRate: computed.demandRate,
      recommendedQuantity: computed.recommendedQuantity,
      reasonCodes: computed.reasonCodes,
      policyChecks: computed.policyChecks,
      riskLevel: computed.riskLevel,
    });

    // Persist recommendation for approval queue and dispatch pipeline.
    const recommendation = await repository.addRecommendation(ctx.tenantId, {
      productId: product.id,
      supplierId: product.supplierId,
      recommendedQuantity: computed.recommendedQuantity,
      estimatedCost: computed.estimatedCost,
      demandRate: computed.demandRate,
      reasonCodes: computed.reasonCodes,
      policyChecks: computed.policyChecks,
      explanation,
      riskLevel: computed.riskLevel,
      requiresApproval: computed.requiresApproval,
      status: computed.requiresApproval ? "HELD" : "PENDING",
    });
    created.push(recommendation);

    // Raise held-order alert so operators can review risky recommendations.
    if (recommendation.requiresApproval) {
      await repository.addAlert(ctx.tenantId, {
        category: "ORDER_HELD",
        severity: "WARNING",
        title: "Replenishment recommendation held",
        message: `Recommendation ${recommendation.id} requires approval.`,
        relatedEntityId: recommendation.id,
        isResolved: false,
      });
    }
  }

  // Emit audit event for run-level traceability.
  await repository.addAudit(ctx.tenantId, {
    actorRole: ctx.role,
    action: "REPLENISHMENT_RUN",
    resourceType: "RecommendationBatch",
    resourceId: "latest",
    metadata: {
      createdCount: created.length,
    },
  });

  return { created };
}

// Approve a held recommendation for downstream PO generation.
export async function approveRecommendation(
  ctx: RequestContext,
  recommendationId: string,
): Promise<OrderRecommendation> {
  const repository = getInventoryRepository();
  const recommendation = (await repository
    .listRecommendations(ctx.tenantId))
    .find((item) => item.id === recommendationId);

  if (!recommendation) {
    throw new NotFoundError("OrderRecommendation");
  }

  // Transition held recommendation to approved state.
  const updated: OrderRecommendation = {
    ...recommendation,
    status: "APPROVED",
    requiresApproval: false,
  };
  await repository.saveRecommendation(updated);

  // Emit audit record for approval action.
  await repository.addAudit(ctx.tenantId, {
    actorRole: ctx.role,
    action: "RECOMMENDATION_APPROVED",
    resourceType: "OrderRecommendation",
    resourceId: recommendationId,
    metadata: {
      previousStatus: recommendation.status,
      newStatus: "APPROVED",
    },
  });

  return updated;
}
