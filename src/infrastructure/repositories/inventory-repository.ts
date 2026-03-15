/**
 * Repository interface and in-memory implementation for inventory domain operations.
 */

import { NotFoundError, ValidationError } from "@/domain/errors";
import { getStore } from "@/infrastructure/store/in-memory-store";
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
import { generateId } from "@/shared/utils/id";
import { nowIso } from "@/shared/utils/time";

// Define repository contract to keep use-cases persistence-agnostic.
export interface InventoryRepository {
  listProducts(tenantId: string): Promise<Product[]>;
  getProduct(tenantId: string, productId: string): Promise<Product>;
  createProduct(
    tenantId: string,
    payload: Omit<Product, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<Product>;
  listSuppliers(tenantId: string): Promise<Supplier[]>;
  ensureDefaultSuppliers(tenantId: string): Promise<void>;
  createBatch(
    tenantId: string,
    payload: Omit<InventoryBatch, "id" | "tenantId" | "createdAt" | "updatedAt" | "receivedAt"> & { receivedAt?: string },
  ): Promise<InventoryBatch>;
  listBatchesByProduct(tenantId: string, productId: string): Promise<InventoryBatch[]>;
  saveBatch(batch: InventoryBatch): Promise<void>;
  addMovement(
    tenantId: string,
    payload: Omit<StockMovement, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<StockMovement>;
  listMovements(tenantId: string): Promise<StockMovement[]>;
  addConsumption(
    tenantId: string,
    payload: Omit<ConsumptionEvent, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<ConsumptionEvent>;
  listConsumptionByProduct(tenantId: string, productId: string): Promise<ConsumptionEvent[]>;
  addRecommendation(
    tenantId: string,
    payload: Omit<OrderRecommendation, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<OrderRecommendation>;
  listRecommendations(tenantId: string): Promise<OrderRecommendation[]>;
  saveRecommendation(rec: OrderRecommendation): Promise<void>;
  addPurchaseOrder(
    tenantId: string,
    payload: Omit<PurchaseOrder, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<PurchaseOrder>;
  listPurchaseOrders(tenantId: string): Promise<PurchaseOrder[]>;
  getPurchaseOrder(tenantId: string, purchaseOrderId: string): Promise<PurchaseOrder>;
  savePurchaseOrder(order: PurchaseOrder): Promise<void>;
  addAlert(
    tenantId: string,
    payload: Omit<Alert, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<Alert>;
  listAlerts(tenantId: string): Promise<Alert[]>;
  addAudit(
    tenantId: string,
    payload: Omit<AuditLog, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<AuditLog>;
  registerIdempotencyKey(key: string): Promise<boolean>;
}

// Implement repository using in-memory arrays for local execution.
export class InMemoryInventoryRepository implements InventoryRepository {
  async listProducts(tenantId: string): Promise<Product[]> {
    // Filter records by tenant to mimic tenancy isolation behavior.
    return getStore().products.filter((item) => item.tenantId === tenantId);
  }

  async getProduct(tenantId: string, productId: string): Promise<Product> {
    // Retrieve product and fail fast when id is unknown.
    const product = getStore().products.find((item) => item.tenantId === tenantId && item.id === productId);
    if (!product) {
      throw new NotFoundError("Product");
    }

    return product;
  }

  async createProduct(
    tenantId: string,
    payload: Omit<Product, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<Product> {
    const store = getStore();

    // Prevent duplicate SKUs inside the same tenant boundary.
    const duplicate = store.products.find(
      (item) => item.tenantId === tenantId && item.sku.toLowerCase() === payload.sku.toLowerCase(),
    );
    if (duplicate) {
      throw new ValidationError(`SKU '${payload.sku}' already exists.`);
    }

    // Build immutable product record with metadata timestamps.
    const product: Product = {
      ...payload,
      id: generateId("prd"),
      tenantId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    store.products.push(product);
    return product;
  }

  async listSuppliers(tenantId: string): Promise<Supplier[]> {
    // Return all suppliers visible to the tenant.
    return getStore().suppliers.filter((item) => item.tenantId === tenantId);
  }

  async ensureDefaultSuppliers(tenantId: string): Promise<void> {
    const store = getStore();
    const existing = store.suppliers.filter((item) => item.tenantId === tenantId);

    // Seed baseline suppliers only when tenant has none.
    if (existing.length === 0) {
      store.suppliers.push(
        {
          id: generateId("sup"),
          tenantId,
          createdAt: nowIso(),
          updatedAt: nowIso(),
          name: "Northline Wholesale",
          email: "orders@northline.example",
          leadTimeDays: 5,
        },
        {
          id: generateId("sup"),
          tenantId,
          createdAt: nowIso(),
          updatedAt: nowIso(),
          name: "Anchor Supply Co.",
          email: "procurement@anchor.example",
          leadTimeDays: 7,
        },
      );
    }
  }

  async createBatch(
    tenantId: string,
    payload: Omit<InventoryBatch, "id" | "tenantId" | "createdAt" | "updatedAt" | "receivedAt"> & {
      receivedAt?: string;
    },
  ): Promise<InventoryBatch> {
    // Persist a new inventory batch record with optional caller-supplied received timestamp.
    const batch: InventoryBatch = {
      ...payload,
      id: generateId("bat"),
      tenantId,
      receivedAt: payload.receivedAt ?? nowIso(),
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    getStore().batches.push(batch);
    return batch;
  }

  async listBatchesByProduct(tenantId: string, productId: string): Promise<InventoryBatch[]> {
    // Return all inventory batches for a product in the current tenant.
    return getStore().batches.filter((batch) => batch.tenantId === tenantId && batch.productId === productId);
  }

  async saveBatch(batch: InventoryBatch): Promise<void> {
    const store = getStore();
    const index = store.batches.findIndex((item) => item.id === batch.id && item.tenantId === batch.tenantId);
    if (index === -1) {
      throw new NotFoundError("InventoryBatch");
    }

    // Update existing batch state after consumption or adjustments.
    store.batches[index] = {
      ...batch,
      updatedAt: nowIso(),
    };
  }

  async addMovement(
    tenantId: string,
    payload: Omit<StockMovement, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<StockMovement> {
    // Persist movement records for immutable inventory ledger visibility.
    const movement: StockMovement = {
      ...payload,
      id: generateId("mov"),
      tenantId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    getStore().movements.push(movement);
    return movement;
  }

  async listMovements(tenantId: string): Promise<StockMovement[]> {
    // Return movement history sorted by occurrence descending.
    return getStore()
      .movements.filter((movement) => movement.tenantId === tenantId)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }

  async addConsumption(
    tenantId: string,
    payload: Omit<ConsumptionEvent, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<ConsumptionEvent> {
    // Persist consumption event for audit and future forecasting.
    const consumption: ConsumptionEvent = {
      ...payload,
      id: generateId("con"),
      tenantId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    getStore().consumptionEvents.push(consumption);
    return consumption;
  }

  async listConsumptionByProduct(tenantId: string, productId: string): Promise<ConsumptionEvent[]> {
    // Return all consumption records used in recommendation demand calculations.
    return getStore().consumptionEvents.filter(
      (event) => event.tenantId === tenantId && event.productId === productId,
    );
  }

  async addRecommendation(
    tenantId: string,
    payload: Omit<OrderRecommendation, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<OrderRecommendation> {
    // Persist recommendation row for operator review and approval state changes.
    const recommendation: OrderRecommendation = {
      ...payload,
      id: generateId("rec"),
      tenantId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    getStore().recommendations.push(recommendation);
    return recommendation;
  }

  async listRecommendations(tenantId: string): Promise<OrderRecommendation[]> {
    // Return newest recommendations first for queue-style UI consumption.
    return getStore()
      .recommendations.filter((recommendation) => recommendation.tenantId === tenantId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveRecommendation(rec: OrderRecommendation): Promise<void> {
    const store = getStore();
    const index = store.recommendations.findIndex((item) => item.id === rec.id && item.tenantId === rec.tenantId);
    if (index === -1) {
      throw new NotFoundError("OrderRecommendation");
    }

    // Apply recommendation state updates such as approval and dispatch status.
    store.recommendations[index] = {
      ...rec,
      updatedAt: nowIso(),
    };
  }

  async addPurchaseOrder(
    tenantId: string,
    payload: Omit<PurchaseOrder, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<PurchaseOrder> {
    // Persist purchase order for downstream dispatch and tracking.
    const purchaseOrder: PurchaseOrder = {
      ...payload,
      id: generateId("po"),
      tenantId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    getStore().purchaseOrders.push(purchaseOrder);
    return purchaseOrder;
  }

  async listPurchaseOrders(tenantId: string): Promise<PurchaseOrder[]> {
    // Return newest purchase orders first for operations visibility.
    return getStore()
      .purchaseOrders.filter((order) => order.tenantId === tenantId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getPurchaseOrder(tenantId: string, purchaseOrderId: string): Promise<PurchaseOrder> {
    // Retrieve purchase order by id for approval and send operations.
    const order = getStore().purchaseOrders.find(
      (item) => item.tenantId === tenantId && item.id === purchaseOrderId,
    );
    if (!order) {
      throw new NotFoundError("PurchaseOrder");
    }

    return order;
  }

  async savePurchaseOrder(order: PurchaseOrder): Promise<void> {
    const store = getStore();
    const index = store.purchaseOrders.findIndex((item) => item.id === order.id && item.tenantId === order.tenantId);
    if (index === -1) {
      throw new NotFoundError("PurchaseOrder");
    }

    // Persist purchase order state change such as SENT or ACKNOWLEDGED.
    store.purchaseOrders[index] = {
      ...order,
      updatedAt: nowIso(),
    };
  }

  async addAlert(
    tenantId: string,
    payload: Omit<Alert, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<Alert> {
    // Persist an operational alert for dashboard and notifications.
    const alert: Alert = {
      ...payload,
      id: generateId("alt"),
      tenantId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    getStore().alerts.push(alert);
    return alert;
  }

  async listAlerts(tenantId: string): Promise<Alert[]> {
    // Return active unresolved alerts first, then by most recent creation time.
    return getStore()
      .alerts.filter((alert) => alert.tenantId === tenantId)
      .sort((a, b) => {
        if (a.isResolved !== b.isResolved) {
          return a.isResolved ? 1 : -1;
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }

  async addAudit(
    tenantId: string,
    payload: Omit<AuditLog, "id" | "tenantId" | "createdAt" | "updatedAt">,
  ): Promise<AuditLog> {
    // Persist immutable audit records for security and operational traceability.
    const audit: AuditLog = {
      ...payload,
      id: generateId("aud"),
      tenantId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    getStore().audits.push(audit);
    return audit;
  }

  async registerIdempotencyKey(key: string): Promise<boolean> {
    const store = getStore();

    // Reject duplicate keys to prevent replay of mutating requests.
    if (store.idempotencyKeys.has(key)) {
      return false;
    }

    store.idempotencyKeys.add(key);
    return true;
  }
}
