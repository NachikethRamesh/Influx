/**
 * Cron request authorization helpers.
 */

import { AuthorizationError, ValidationError } from "@/domain/errors";
import { getCronSecret } from "@/shared/config/env";

// Verify cron request bearer token matches configured secret.
export function requireCronAuthorization(request: Request): void {
  const secret = getCronSecret();
  if (!secret) {
    throw new ValidationError("CRON_SECRET is not configured.");
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new AuthorizationError("Missing cron authorization header.");
  }

  const token = authHeader.replace("Bearer ", "").trim();
  if (token !== secret) {
    throw new AuthorizationError("Invalid cron authorization token.");
  }
}
