/**
 * Purchase order creation, listing, and dispatch use-cases.
 */

import { NotFoundError, ValidationError } from "@/domain/errors";
import { getInventoryRepository } from "@/infrastructure/repositories/repository-factory";
import { generatePurchaseOrderDocuments } from "@/infrastructure/documents/purchase-order-document-service";
import { dispatchSupplierEmail } from "@/infrastructure/dispatch/supplier-email-dispatcher";
import type { PurchaseOrder, RequestContext } from "@/shared/types";
import { nowIso } from "@/shared/utils/time";

// List current purchase orders.
export async function listPurchaseOrders(ctx: RequestContext): Promise<PurchaseOrder[]> {
  const repository = getInventoryRepository();
  return repository.listPurchaseOrders(ctx.tenantId);
}

// Materialize purchase orders from eligible recommendations.
export async function createPurchaseOrdersFromRecommendations(ctx: RequestContext): Promise<PurchaseOrder[]> {
  const repository = getInventoryRepository();
  const recommendations = (await repository
    .listRecommendations(ctx.tenantId))
    .filter((item) => item.status === "PENDING" || item.status === "APPROVED");
  const existingOrders = await repository.listPurchaseOrders(ctx.tenantId);
  const existingRecommendationIds = new Set(
    existingOrders.map((order) => order.recommendationId).filter((value): value is string => Boolean(value)),
  );
  const eligibleRecommendations = recommendations.filter(
    (item) => !existingRecommendationIds.has(item.id),
  );

  const created: PurchaseOrder[] = [];

  // Convert each eligible recommendation into a draft purchase order.
  for (const recommendation of eligibleRecommendations) {
    const product = await repository.getProduct(ctx.tenantId, recommendation.productId);
    const unitCost = product.price;
    const lineTotal = unitCost * recommendation.recommendedQuantity;
    const orderStatus =
      recommendation.status === "APPROVED"
        ? "APPROVED"
        : recommendation.riskLevel === "HIGH"
          ? "HELD"
          : "APPROVED";

    // Persist purchase order with one line item for v1 simplicity.
    const order = await repository.addPurchaseOrder(ctx.tenantId, {
      supplierId: recommendation.supplierId,
      recommendationId: recommendation.id,
      status: orderStatus,
      totalAmount: lineTotal,
      lines: [
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          quantity: recommendation.recommendedQuantity,
          unitCost,
          lineTotal,
        },
      ],
    });
    created.push(order);

    // Mark recommendation as sent-ready status according to order state.
    recommendation.status = order.status === "HELD" ? "HELD" : "APPROVED";
    await repository.saveRecommendation(recommendation);
  }

  // Audit PO generation outcome for operational tracing.
  await repository.addAudit(ctx.tenantId, {
    actorRole: ctx.role,
    action: "PURCHASE_ORDERS_GENERATED",
    resourceType: "PurchaseOrderBatch",
    resourceId: "latest",
    metadata: {
      createdCount: created.length,
    },
  });

  return created;
}

// Dispatch a purchase order through supplier email service.
export async function sendPurchaseOrder(
  ctx: RequestContext,
  purchaseOrderId: string,
): Promise<PurchaseOrder> {
  const repository = getInventoryRepository();
  const order = await repository.getPurchaseOrder(ctx.tenantId, purchaseOrderId);

  // Block sending for orders that still require manual release.
  if (order.status === "HELD") {
    throw new ValidationError("Held purchase order must be approved before send.");
  }

  if (order.status === "SENT") {
    return order;
  }

  const supplier = (await repository
    .listSuppliers(ctx.tenantId))
    .find((item) => item.id === order.supplierId);
  if (!supplier) {
    throw new NotFoundError("Supplier");
  }

  // Build PO documents attached to supplier email.
  const documents = await generatePurchaseOrderDocuments({
    order,
    supplier,
  });

  const dispatch = await dispatchSupplierEmail({
    to: supplier.email,
    subject: `Purchase Order ${order.id}`,
    text: `Please find attached purchase order ${order.id} for fulfillment.`,
    attachments: [
      {
        filename: `${order.id}.pdf`,
        content: documents.pdf,
        contentType: "application/pdf",
      },
      {
        filename: `${order.id}.csv`,
        content: documents.csv,
        contentType: "text/csv",
      },
    ],
  });

  // Raise alert when dispatch failed even after retries.
  if (!dispatch.accepted) {
    await repository.addAlert(ctx.tenantId, {
      category: "PO_SEND_FAILURE",
      severity: "CRITICAL",
      title: `Failed to send purchase order ${order.id}`,
      message: dispatch.error ?? "Unknown supplier dispatch error.",
      relatedEntityId: order.id,
      isResolved: false,
    });
    throw new ValidationError(dispatch.error ?? "Supplier dispatch failed.");
  }

  // Mark order sent and set dispatch timestamp.
  const updated: PurchaseOrder = {
    ...order,
    status: "SENT",
    sentAt: nowIso(),
  };
  await repository.savePurchaseOrder(updated);

  // Mark linked recommendation as auto-sent for visibility.
  if (order.recommendationId) {
    const recommendation = (await repository
      .listRecommendations(ctx.tenantId))
      .find((item) => item.id === order.recommendationId);
    if (recommendation) {
      recommendation.status = "AUTO_SENT";
      await repository.saveRecommendation(recommendation);
    }
  }

  // Record audit entry for procurement dispatch action.
  await repository.addAudit(ctx.tenantId, {
    actorRole: ctx.role,
    action: "PURCHASE_ORDER_SENT",
    resourceType: "PurchaseOrder",
    resourceId: updated.id,
    metadata: {
      supplierEmail: supplier.email,
      totalAmount: updated.totalAmount,
      dispatchAttempts: dispatch.attempts,
    },
  });

  return updated;
}
