/**
 * Idempotency helper use-case for mutation endpoints.
 */

import { IdempotencyConflictError, ValidationError } from "@/domain/errors";
import { getInventoryRepository } from "@/infrastructure/repositories/repository-factory";
import type { RequestContext } from "@/shared/types";

// Enforce idempotency token presence and uniqueness.
export async function ensureIdempotency(ctx: RequestContext): Promise<string> {
  // Reject state-changing requests that do not provide a key.
  if (!ctx.idempotencyKey) {
    throw new ValidationError("Missing required Idempotency-Key header.");
  }

  const repository = getInventoryRepository();
  const registered = await repository.registerIdempotencyKey(ctx.idempotencyKey);

  // Reject duplicate key usage to avoid replay behavior.
  if (!registered) {
    throw new IdempotencyConflictError(ctx.idempotencyKey);
  }

  return ctx.idempotencyKey;
}
