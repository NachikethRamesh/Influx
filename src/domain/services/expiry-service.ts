/**
 * Expiry policy service that determines consumable batches and warning windows.
 */

import { ValidationError } from "@/domain/errors";
import { EXPIRY_WARNING_DAYS } from "@/shared/constants";
import type { InventoryBatch } from "@/shared/types";
import { daysBetween, isPast, nowIso } from "@/shared/utils/time";

// Select valid inventory batches for FEFO-style consumption.
export function selectConsumableBatches(
  batches: InventoryBatch[],
  requiredQuantity: number,
): { selected: InventoryBatch[]; isSufficient: boolean } {
  // Filter out expired or depleted batches before attempting allocation.
  const validBatches = batches
    .filter((batch) => batch.quantityRemaining > 0 && (!batch.expiryDate || !isPast(batch.expiryDate)))
    .sort((a, b) => {
      // Prefer earliest expiry first for safer inventory usage behavior.
      const aExpiry = a.expiryDate ?? "9999-12-31T00:00:00.000Z";
      const bExpiry = b.expiryDate ?? "9999-12-31T00:00:00.000Z";
      return aExpiry.localeCompare(bExpiry);
    });

  let runningTotal = 0;
  const selected: InventoryBatch[] = [];

  // Accumulate batches until requested quantity is covered or stock is exhausted.
  for (const batch of validBatches) {
    if (runningTotal >= requiredQuantity) {
      break;
    }

    runningTotal += batch.quantityRemaining;
    selected.push(batch);
  }

  return { selected, isSufficient: runningTotal >= requiredQuantity };
}

// Validate that consumption can proceed under expiry and quantity policies.
export function ensureConsumableStock(
  batches: InventoryBatch[],
  quantity: number,
): InventoryBatch[] {
  const result = selectConsumableBatches(batches, quantity);

  // Reject operation if enough non-expired stock is not available.
  if (!result.isSufficient) {
    throw new ValidationError("Insufficient non-expired stock for requested consumption.");
  }

  return result.selected;
}

// Return true when a batch is within configured warning window.
export function isNearExpiry(expiryDate: string): boolean {
  // Compare current time against expiry date using day-level threshold.
  return daysBetween(nowIso(), expiryDate) <= EXPIRY_WARNING_DAYS;
}
