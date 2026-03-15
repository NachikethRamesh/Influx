/**
 * Runtime validation schemas for external API input.
 * Typescript types are not treated as a security boundary.
 */

import { z } from "zod";

// Validate product creation payload.
export const createProductSchema = z.object({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).default(""),
  unit: z.string().trim().min(1).max(24).default("unit"),
  price: z.number().nonnegative(),
  supplierId: z.string().trim().min(1),
  safetyStock: z.number().int().nonnegative().default(10),
  reorderPoint: z.number().int().nonnegative().default(20),
  maxOrderQuantity: z.number().int().positive().default(200),
  budgetCapPerOrder: z.number().positive().default(5000),
});

// Validate stock receiving payload.
export const receiveInventorySchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().positive(),
  unitCost: z.number().nonnegative(),
  expiryDate: z.string().datetime().optional(),
});

// Validate manual consumption payload.
export const consumeInventorySchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().positive(),
  reason: z.string().trim().min(2).max(200),
});

// Validate replenishment approval payload.
export const approveRecommendationSchema = z.object({
  recommendationId: z.string().trim().min(1),
});

// Validate purchase order send payload.
export const sendPurchaseOrderSchema = z.object({
  purchaseOrderId: z.string().trim().min(1),
});

// Validate CSV row shape for batch consumption import.
export const consumptionCsvRowSchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.coerce.number().positive(),
  reason: z.string().trim().min(2).max(200),
  occurredAt: z.string().datetime().optional(),
});
