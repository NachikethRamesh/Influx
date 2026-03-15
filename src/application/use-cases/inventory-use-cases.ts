/**
 * Inventory receiving and stock query use-cases.
 */

import { NotFoundError, ValidationError } from "@/domain/errors";
import { ensureConsumableStock } from "@/domain/services/expiry-service";
import { getInventoryRepository } from "@/infrastructure/repositories/repository-factory";
import type { InventoryBatch, RequestContext } from "@/shared/types";
import { nowIso } from "@/shared/utils/time";

// Return tenant-wide inventory snapshot grouped by product.
export async function getInventorySnapshot(ctx: RequestContext): Promise<{
  byProduct: Array<{ productId: string; sku: string; name: string; availableQuantity: number }>;
}> {
  const repository = getInventoryRepository();
  const products = await repository.listProducts(ctx.tenantId);

  // Aggregate stock quantities by product for dashboard consumption.
  const byProduct = await Promise.all(products.map(async (product) => {
    const batches = await repository.listBatchesByProduct(ctx.tenantId, product.id);
    const availableQuantity = batches.reduce((sum, batch) => sum + batch.quantityRemaining, 0);

    return {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      availableQuantity,
    };
  }));

  return { byProduct };
}

// Receive inventory into a new batch and emit movement/audit entries.
export async function receiveInventory(
  ctx: RequestContext,
  payload: { productId: string; quantity: number; unitCost: number; expiryDate?: string },
): Promise<InventoryBatch> {
  const repository = getInventoryRepository();

  // Ensure referenced product exists before creating stock records.
  const product = (await repository.listProducts(ctx.tenantId)).find((item) => item.id === payload.productId);
  if (!product) {
    throw new NotFoundError("Product");
  }

  // Persist new inventory batch for stock availability.
  const batch = await repository.createBatch(ctx.tenantId, {
    productId: payload.productId,
    quantityRemaining: payload.quantity,
    unitCost: payload.unitCost,
    expiryDate: payload.expiryDate,
  });

  // Create stock movement row for immutable stock ledger.
  await repository.addMovement(ctx.tenantId, {
    productId: payload.productId,
    movementType: "RECEIVE",
    quantity: payload.quantity,
    reason: "Stock received",
    batchId: batch.id,
    occurredAt: nowIso(),
  });

  // Emit audit record to support traceability.
  await repository.addAudit(ctx.tenantId, {
    actorRole: ctx.role,
    action: "INVENTORY_RECEIVED",
    resourceType: "InventoryBatch",
    resourceId: batch.id,
    metadata: {
      productId: payload.productId,
      quantity: payload.quantity,
      unitCost: payload.unitCost,
      hasExpiry: Boolean(payload.expiryDate),
    },
  });

  return batch;
}

// Consume inventory using FEFO batch selection and expiry-safe policies.
export async function consumeInventory(
  ctx: RequestContext,
  payload: { productId: string; quantity: number; reason: string; idempotencyKey: string },
): Promise<{ consumedFromBatches: Array<{ batchId: string; quantity: number }> }> {
  const repository = getInventoryRepository();
  const product = (await repository.listProducts(ctx.tenantId)).find((item) => item.id === payload.productId);

  if (!product) {
    throw new NotFoundError("Product");
  }

  // Load all batches to run FEFO allocation and expiry checks.
  const batches = await repository.listBatchesByProduct(ctx.tenantId, payload.productId);
  const consumableBatches = ensureConsumableStock(batches, payload.quantity);

  let remaining = payload.quantity;
  const consumedFromBatches: Array<{ batchId: string; quantity: number }> = [];

  // Allocate consumption quantity across selected batches in order.
  for (const batch of consumableBatches) {
    if (remaining <= 0) {
      break;
    }

    const consumeFromBatch = Math.min(batch.quantityRemaining, remaining);
    const updated = { ...batch, quantityRemaining: batch.quantityRemaining - consumeFromBatch };
    await repository.saveBatch(updated);

    consumedFromBatches.push({ batchId: batch.id, quantity: consumeFromBatch });
    remaining -= consumeFromBatch;
  }

  if (remaining > 0) {
    throw new ValidationError("Unexpected allocation failure while consuming stock.");
  }

  // Persist consumption event for demand forecasting.
  const consumptionEvent = await repository.addConsumption(ctx.tenantId, {
    productId: payload.productId,
    quantity: payload.quantity,
    reason: payload.reason,
    source: "MANUAL",
    occurredAt: nowIso(),
    idempotencyKey: payload.idempotencyKey,
  });

  // Persist stock movement to maintain movement ledger continuity.
  await repository.addMovement(ctx.tenantId, {
    productId: payload.productId,
    movementType: "CONSUME",
    quantity: -payload.quantity,
    reason: payload.reason,
    referenceId: consumptionEvent.id,
    occurredAt: nowIso(),
  });

  // Emit low stock alert when inventory falls under reorder point.
  const remainingStock = (await repository
    .listBatchesByProduct(ctx.tenantId, payload.productId))
    .reduce((sum, batch) => sum + batch.quantityRemaining, 0);
  if (remainingStock <= product.reorderPoint) {
    await repository.addAlert(ctx.tenantId, {
      category: "LOW_STOCK",
      severity: "WARNING",
      title: `Low stock for ${product.name}`,
      message: `${product.sku} is at ${remainingStock} ${product.unit}.`,
      relatedEntityId: product.id,
      isResolved: false,
    });
  }

  // Emit audit record for compliance and forensic trails.
  await repository.addAudit(ctx.tenantId, {
    actorRole: ctx.role,
    action: "INVENTORY_CONSUMED",
    resourceType: "Product",
    resourceId: payload.productId,
    metadata: {
      quantity: payload.quantity,
      reason: payload.reason,
    },
  });

  return { consumedFromBatches };
}
