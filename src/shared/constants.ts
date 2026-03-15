/**
 * Shared constants used by rules and default configurations.
 */

// Set a default tenant for local development mode.
export const DEFAULT_TENANT_ID = "tenant-demo";

// Set default role used by local demo UI when auth is not wired yet.
export const DEFAULT_ROLE = "Admin";

// Define default low-stock threshold used when product policy is absent.
export const DEFAULT_REORDER_POINT = 20;

// Define default safety stock value for new SKUs.
export const DEFAULT_SAFETY_STOCK = 10;

// Define default max order quantity to prevent runaway replenishment.
export const DEFAULT_MAX_ORDER_QUANTITY = 200;

// Define default budget cap per generated purchase order.
export const DEFAULT_BUDGET_CAP = 5000;

// Define days before expiry used for proactive warning alert generation.
export const EXPIRY_WARNING_DAYS = 14;

// Define system actor string used for automated background flows.
export const SYSTEM_ACTOR_ROLE = "Admin";
