/**
 * In-memory data store for local development and demo flows.
 * The interfaces here are shaped so a Supabase repository can replace this implementation.
 */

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

// Define single global store shape so data survives hot reload in dev mode.
interface InMemoryStore {
  products: Product[];
  suppliers: Supplier[];
  batches: InventoryBatch[];
  movements: StockMovement[];
  consumptionEvents: ConsumptionEvent[];
  recommendations: OrderRecommendation[];
  purchaseOrders: PurchaseOrder[];
  alerts: Alert[];
  audits: AuditLog[];
  idempotencyKeys: Set<string>;
}

// Extend global namespace to preserve state during Next.js dev recompilations.
declare global {
  var __influxStore__: InMemoryStore | undefined;
}

// Initialize store lazily and seed it with one supplier for first-use flows.
export function getStore(): InMemoryStore {
  if (!global.__influxStore__) {
    global.__influxStore__ = {
      products: [],
      suppliers: [],
      batches: [],
      movements: [],
      consumptionEvents: [],
      recommendations: [],
      purchaseOrders: [],
      alerts: [],
      audits: [],
      idempotencyKeys: new Set<string>(),
    };
  }

  return global.__influxStore__;
}
