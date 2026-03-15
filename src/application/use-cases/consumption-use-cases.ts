/**
 * Consumption import and query use-cases.
 */

import { parse } from "csv-parse/sync";
import { consumeInventory } from "@/application/use-cases/inventory-use-cases";
import { ValidationError } from "@/domain/errors";
import { consumptionCsvRowSchema } from "@/shared/http/schemas";
import type { RequestContext } from "@/shared/types";
import { generateId } from "@/shared/utils/id";

// Parse and process CSV payload of consumption events.
export async function importConsumptionCsv(
  ctx: RequestContext,
  csvText: string,
): Promise<{
  processed: number;
  failed: number;
  failures: Array<{ row: number; message: string }>;
}> {
  // Reject empty CSV bodies to avoid silent no-op imports.
  if (!csvText.trim()) {
    throw new ValidationError("CSV content cannot be empty.");
  }

  // Parse CSV rows as records keyed by header names.
  const records = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  let processed = 0;
  let failed = 0;
  const failures: Array<{ row: number; message: string }> = [];

  // Validate and process each row while capturing row-level failures.
  for (const [index, record] of records.entries()) {
    try {
      const parsed = consumptionCsvRowSchema.parse(record);
      await consumeInventory(ctx, {
        productId: parsed.productId,
        quantity: parsed.quantity,
        reason: parsed.reason,
        idempotencyKey: generateId("csv"),
      });
      processed += 1;
    } catch (error) {
      failed += 1;
      failures.push({
        row: index + 2,
        message: error instanceof Error ? error.message : "Unknown CSV parsing error.",
      });
    }
  }

  return { processed, failed, failures };
}
