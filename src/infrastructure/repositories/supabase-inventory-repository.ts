/**
 * Supabase-backed repository implementation.
 */

import { NotFoundError, ValidationError } from "@/domain/errors";
import { createSupabaseAdminClient } from "@/infrastructure/supabase/client";
import type {
  Alert,
  AuditLog,
  ConsumptionEvent,
  InventoryBatch,
  OrderRecommendation,
  Product,
  PurchaseOrder,
  StockMovement,
  Supplier,
} from "@/shared/types";
import type { InventoryRepository } from "@/infrastructure/repositories/inventory-repository";
import { nowIso } from "@/shared/utils/time";

// Implement persistence against Supabase Postgres tables.
export class SupabaseInventoryRepository implements InventoryRepository {
  private readonly db = createSupabaseAdminClient();

  async listProducts(tenantId: string): Promise<Product[]> {
    const { data, error } = await this.db.from("products").select("*").eq("tenant_id", tenantId).order("created_at");
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapProduct);
  }

  async getProduct(tenantId: string, productId: string): Promise<Product> {
    const { data, error } = await this.db
      .from("products")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("id", productId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new NotFoundError("Product");
    return mapProduct(data);
  }

  async createProduct(
    tenantId: string,
    payload: Omit<Product, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<Product> {
    const insert = {
      tenant_id: tenantId,
      sku: payload.sku,
      name: payload.name,
      description: payload.description,
      unit: payload.unit,
      price: payload.price,
      supplier_id: payload.supplierId,
      safety_stock: payload.safetyStock,
      reorder_point: payload.reorderPoint,
      max_order_quantity: payload.maxOrderQuantity,
      budget_cap_per_order: payload.budgetCapPerOrder,
    };
    const { data, error } = await this.db.from("products").insert(insert).select("*").single();
    if (error) {
      if (error.message.includes("products_tenant_id_sku_key")) {
        throw new ValidationError(`SKU '${payload.sku}' already exists.`);
      }
      throw new Error(error.message);
    }
    return mapProduct(data);
  }

  async listSuppliers(tenantId: string): Promise<Supplier[]> {
    const { data, error } = await this.db
      .from("suppliers")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at");
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapSupplier);
  }

  async ensureDefaultSuppliers(tenantId: string): Promise<void> {
    const { count, error } = await this.db
      .from("suppliers")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
    if ((count ?? 0) > 0) return;

    const { error: insertError } = await this.db.from("suppliers").insert([
      {
        tenant_id: tenantId,
        name: "Northline Wholesale",
        email: "orders@northline.example",
        lead_time_days: 5,
      },
      {
        tenant_id: tenantId,
        name: "Anchor Supply Co.",
        email: "procurement@anchor.example",
        lead_time_days: 7,
      },
    ]);
    if (insertError) throw new Error(insertError.message);
  }

  async createBatch(
    tenantId: string,
    payload: Omit<InventoryBatch, "id" | "tenantId" | "createdAt" | "updatedAt" | "receivedAt"> & {
      receivedAt?: string;
    },
  ): Promise<InventoryBatch> {
    const { data, error } = await this.db
      .from("inventory_batches")
      .insert({
        tenant_id: tenantId,
        product_id: payload.productId,
        quantity_remaining: payload.quantityRemaining,
        unit_cost: payload.unitCost,
        received_at: payload.receivedAt ?? nowIso(),
        expiry_date: payload.expiryDate ?? null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapBatch(data);
  }

  async listBatchesByProduct(tenantId: string, productId: string): Promise<InventoryBatch[]> {
    const { data, error } = await this.db
      .from("inventory_batches")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("product_id", productId)
      .order("received_at");
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapBatch);
  }

  async saveBatch(batch: InventoryBatch): Promise<void> {
    const { error } = await this.db
      .from("inventory_batches")
      .update({
        quantity_remaining: batch.quantityRemaining,
        unit_cost: batch.unitCost,
        expiry_date: batch.expiryDate ?? null,
        updated_at: nowIso(),
      })
      .eq("tenant_id", batch.tenantId)
      .eq("id", batch.id);
    if (error) throw new Error(error.message);
  }

  async addMovement(
    tenantId: string,
    payload: Omit<StockMovement, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<StockMovement> {
    const { data, error } = await this.db
      .from("stock_movements")
      .insert({
        tenant_id: tenantId,
        product_id: payload.productId,
        movement_type: payload.movementType,
        quantity: payload.quantity,
        reason: payload.reason,
        batch_id: payload.batchId ?? null,
        reference_id: payload.referenceId ?? null,
        occurred_at: payload.occurredAt,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapMovement(data);
  }

  async listMovements(tenantId: string): Promise<StockMovement[]> {
    const { data, error } = await this.db
      .from("stock_movements")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("occurred_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapMovement);
  }

  async addConsumption(
    tenantId: string,
    payload: Omit<ConsumptionEvent, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<ConsumptionEvent> {
    const { data, error } = await this.db
      .from("consumption_events")
      .insert({
        tenant_id: tenantId,
        product_id: payload.productId,
        quantity: payload.quantity,
        reason: payload.reason,
        source: payload.source,
        occurred_at: payload.occurredAt,
        idempotency_key: payload.idempotencyKey,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapConsumption(data);
  }

  async listConsumptionByProduct(tenantId: string, productId: string): Promise<ConsumptionEvent[]> {
    const { data, error } = await this.db
      .from("consumption_events")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("product_id", productId)
      .order("occurred_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapConsumption);
  }

  async addRecommendation(
    tenantId: string,
    payload: Omit<OrderRecommendation, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<OrderRecommendation> {
    const { data, error } = await this.db
      .from("order_recommendations")
      .insert({
        tenant_id: tenantId,
        product_id: payload.productId,
        supplier_id: payload.supplierId,
        recommended_quantity: payload.recommendedQuantity,
        estimated_cost: payload.estimatedCost,
        demand_rate: payload.demandRate,
        reason_codes: payload.reasonCodes,
        policy_checks: payload.policyChecks,
        risk_level: payload.riskLevel,
        requires_approval: payload.requiresApproval,
        status: payload.status,
        explanation: payload.explanation ?? null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapRecommendation(data);
  }

  async listRecommendations(tenantId: string): Promise<OrderRecommendation[]> {
    const { data, error } = await this.db
      .from("order_recommendations")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapRecommendation);
  }

  async saveRecommendation(rec: OrderRecommendation): Promise<void> {
    const { error } = await this.db
      .from("order_recommendations")
      .update({
        status: rec.status,
        requires_approval: rec.requiresApproval,
        risk_level: rec.riskLevel,
        explanation: rec.explanation ?? null,
        updated_at: nowIso(),
      })
      .eq("tenant_id", rec.tenantId)
      .eq("id", rec.id);
    if (error) throw new Error(error.message);
  }

  async addPurchaseOrder(
    tenantId: string,
    payload: Omit<PurchaseOrder, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<PurchaseOrder> {
    const { data, error } = await this.db
      .from("purchase_orders")
      .insert({
        tenant_id: tenantId,
        supplier_id: payload.supplierId,
        recommendation_id: payload.recommendationId ?? null,
        status: payload.status,
        total_amount: payload.totalAmount,
        sent_at: payload.sentAt ?? null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const orderId = data.id as string;
    const lineRows = payload.lines.map((line) => ({
      tenant_id: tenantId,
      purchase_order_id: orderId,
      product_id: line.productId,
      sku: line.sku,
      name: line.name,
      quantity: line.quantity,
      unit_cost: line.unitCost,
      line_total: line.lineTotal,
    }));
    if (lineRows.length > 0) {
      const { error: lineError } = await this.db.from("purchase_order_lines").insert(lineRows);
      if (lineError) throw new Error(lineError.message);
    }

    return this.getPurchaseOrder(tenantId, orderId);
  }

  async listPurchaseOrders(tenantId: string): Promise<PurchaseOrder[]> {
    const { data, error } = await this.db
      .from("purchase_orders")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const rows = data ?? [];
    const ids = rows.map((item) => item.id as string);
    const linesByOrder = await this.fetchOrderLinesByOrderId(tenantId, ids);
    return rows.map((row) => mapPurchaseOrder(row, linesByOrder.get(row.id as string) ?? []));
  }

  async getPurchaseOrder(tenantId: string, purchaseOrderId: string): Promise<PurchaseOrder> {
    const { data, error } = await this.db
      .from("purchase_orders")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("id", purchaseOrderId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new NotFoundError("PurchaseOrder");

    const linesByOrder = await this.fetchOrderLinesByOrderId(tenantId, [purchaseOrderId]);
    return mapPurchaseOrder(data, linesByOrder.get(purchaseOrderId) ?? []);
  }

  async savePurchaseOrder(order: PurchaseOrder): Promise<void> {
    const { error } = await this.db
      .from("purchase_orders")
      .update({
        status: order.status,
        total_amount: order.totalAmount,
        sent_at: order.sentAt ?? null,
        updated_at: nowIso(),
      })
      .eq("tenant_id", order.tenantId)
      .eq("id", order.id);
    if (error) throw new Error(error.message);
  }

  async addAlert(tenantId: string, payload: Omit<Alert, "id" | "tenantId" | "createdAt" | "updatedAt">): Promise<Alert> {
    const { data, error } = await this.db
      .from("alerts")
      .insert({
        tenant_id: tenantId,
        category: payload.category,
        severity: payload.severity,
        title: payload.title,
        message: payload.message,
        related_entity_id: payload.relatedEntityId ?? null,
        is_resolved: payload.isResolved,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapAlert(data);
  }

  async listAlerts(tenantId: string): Promise<Alert[]> {
    const { data, error } = await this.db
      .from("alerts")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapAlert);
  }

  async addAudit(
    tenantId: string,
    payload: Omit<AuditLog, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<AuditLog> {
    const { data, error } = await this.db
      .from("audit_logs")
      .insert({
        tenant_id: tenantId,
        actor_role: payload.actorRole,
        action: payload.action,
        resource_type: payload.resourceType,
        resource_id: payload.resourceId,
        metadata: payload.metadata,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapAuditLog(data);
  }

  async registerIdempotencyKey(key: string): Promise<boolean> {
    const { error } = await this.db.from("idempotency_keys").insert({
      key,
      created_at: nowIso(),
    });
    if (!error) return true;
    if (error.message.includes("duplicate key")) return false;
    throw new Error(error.message);
  }

  private async fetchOrderLinesByOrderId(tenantId: string, orderIds: string[]) {
    const map = new Map<string, PurchaseOrder["lines"]>();
    if (orderIds.length === 0) {
      return map;
    }

    const { data, error } = await this.db
      .from("purchase_order_lines")
      .select("*")
      .eq("tenant_id", tenantId)
      .in("purchase_order_id", orderIds);
    if (error) throw new Error(error.message);

    for (const row of data ?? []) {
      const orderId = row.purchase_order_id as string;
      const line = {
        productId: row.product_id as string,
        sku: row.sku as string,
        name: row.name as string,
        quantity: Number(row.quantity),
        unitCost: Number(row.unit_cost),
        lineTotal: Number(row.line_total),
      };
      map.set(orderId, [...(map.get(orderId) ?? []), line]);
    }
    return map;
  }
}

// Map product row to shared domain shape.
function mapProduct(row: Record<string, unknown>): Product {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    sku: row.sku as string,
    name: row.name as string,
    description: row.description as string,
    unit: row.unit as string,
    price: Number(row.price),
    supplierId: row.supplier_id as string,
    safetyStock: Number(row.safety_stock),
    reorderPoint: Number(row.reorder_point),
    maxOrderQuantity: Number(row.max_order_quantity),
    budgetCapPerOrder: Number(row.budget_cap_per_order),
  };
}

// Map supplier row to shared domain shape.
function mapSupplier(row: Record<string, unknown>): Supplier {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    name: row.name as string,
    email: row.email as string,
    leadTimeDays: Number(row.lead_time_days),
  };
}

// Map inventory batch row to shared domain shape.
function mapBatch(row: Record<string, unknown>): InventoryBatch {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    productId: row.product_id as string,
    quantityRemaining: Number(row.quantity_remaining),
    unitCost: Number(row.unit_cost),
    receivedAt: row.received_at as string,
    expiryDate: (row.expiry_date as string | null) ?? undefined,
  };
}

// Map stock movement row to shared domain shape.
function mapMovement(row: Record<string, unknown>): StockMovement {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    productId: row.product_id as string,
    movementType: row.movement_type as StockMovement["movementType"],
    quantity: Number(row.quantity),
    reason: row.reason as string,
    batchId: (row.batch_id as string | null) ?? undefined,
    referenceId: (row.reference_id as string | null) ?? undefined,
    occurredAt: row.occurred_at as string,
  };
}

// Map consumption row to shared domain shape.
function mapConsumption(row: Record<string, unknown>): ConsumptionEvent {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    productId: row.product_id as string,
    quantity: Number(row.quantity),
    reason: row.reason as string,
    source: row.source as ConsumptionEvent["source"],
    occurredAt: row.occurred_at as string,
    idempotencyKey: row.idempotency_key as string,
  };
}

// Map recommendation row to shared domain shape.
function mapRecommendation(row: Record<string, unknown>): OrderRecommendation {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    productId: row.product_id as string,
    supplierId: row.supplier_id as string,
    recommendedQuantity: Number(row.recommended_quantity),
    estimatedCost: Number(row.estimated_cost),
    demandRate: Number(row.demand_rate),
    reasonCodes: ((row.reason_codes as string[] | null) ?? []) as string[],
    policyChecks: ((row.policy_checks as string[] | null) ?? []) as string[],
    riskLevel: row.risk_level as OrderRecommendation["riskLevel"],
    requiresApproval: Boolean(row.requires_approval),
    status: row.status as OrderRecommendation["status"],
    explanation: (row.explanation as string | null) ?? undefined,
  };
}

// Map purchase order row and lines to shared domain shape.
function mapPurchaseOrder(row: Record<string, unknown>, lines: PurchaseOrder["lines"]): PurchaseOrder {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    supplierId: row.supplier_id as string,
    recommendationId: (row.recommendation_id as string | null) ?? undefined,
    status: row.status as PurchaseOrder["status"],
    totalAmount: Number(row.total_amount),
    lines,
    sentAt: (row.sent_at as string | null) ?? undefined,
  };
}

// Map alert row to shared domain shape.
function mapAlert(row: Record<string, unknown>): Alert {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    category: row.category as Alert["category"],
    severity: row.severity as Alert["severity"],
    title: row.title as string,
    message: row.message as string,
    relatedEntityId: (row.related_entity_id as string | null) ?? undefined,
    isResolved: Boolean(row.is_resolved),
  };
}

// Map audit row to shared domain shape.
function mapAuditLog(row: Record<string, unknown>): AuditLog {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    actorRole: row.actor_role as AuditLog["actorRole"],
    action: row.action as string,
    resourceType: row.resource_type as string,
    resourceId: row.resource_id as string,
    metadata: (row.metadata as Record<string, string | number | boolean | null>) ?? {},
  };
}
