/**
 * Product and supplier use-cases.
 */

import { ValidationError } from "@/domain/errors";
import { getInventoryRepository } from "@/infrastructure/repositories/repository-factory";
import type { Product, RequestContext, Supplier } from "@/shared/types";

// Return all products and suppliers needed to populate catalog management screens.
export async function listCatalog(
  ctx: RequestContext,
): Promise<{ products: Product[]; suppliers: Supplier[] }> {
  const repository = getInventoryRepository();

  // Ensure default suppliers exist for smooth local onboarding.
  await repository.ensureDefaultSuppliers(ctx.tenantId);

  return {
    products: await repository.listProducts(ctx.tenantId),
    suppliers: await repository.listSuppliers(ctx.tenantId),
  };
}

// Create a new SKU record with policy defaults and audit event.
export async function createProduct(
  ctx: RequestContext,
  payload: Omit<Product, "id" | "tenantId" | "createdAt" | "updatedAt">,
): Promise<Product> {
  const repository = getInventoryRepository();

  // Validate supplier ownership before creating product relationships.
  const supplierExists = (await repository
    .listSuppliers(ctx.tenantId))
    .some((supplier) => supplier.id === payload.supplierId);
  if (!supplierExists) {
    throw new ValidationError("Supplier does not exist for this tenant.");
  }

  // Persist product and emit audit log entry.
  const product = await repository.createProduct(ctx.tenantId, payload);
  await repository.addAudit(ctx.tenantId, {
    actorRole: ctx.role,
    action: "PRODUCT_CREATED",
    resourceType: "Product",
    resourceId: product.id,
    metadata: {
      sku: product.sku,
      supplierId: product.supplierId,
    },
  });

  return product;
}
