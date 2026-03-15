/**
 * Request context extraction and RBAC helper functions.
 */

import { headers } from "next/headers";
import { AuthorizationError, ValidationError } from "@/domain/errors";
import { DEFAULT_ROLE, DEFAULT_TENANT_ID } from "@/shared/constants";
import { getSupabaseEnv, isInMemoryDbEnabled } from "@/shared/config/env";
import { createSupabaseAdminClient, createSupabaseAuthClient } from "@/infrastructure/supabase/client";
import type { RequestContext, UserRole } from "@/shared/types";

// Parse request context from headers with safe defaults for local development.
export async function getRequestContext(): Promise<RequestContext> {
  // Use Next.js headers API so route handlers stay server-side only.
  const hdrs = await headers();

  // Read idempotency key for mutation replay protection.
  const idempotencyKey = hdrs.get("Idempotency-Key") ?? undefined;

  // Resolve auth-driven context when Supabase auth is configured and token is present.
  const supabaseEnv = getSupabaseEnv();
  const authHeader = hdrs.get("authorization");
  if (!isInMemoryDbEnabled() && supabaseEnv.configured && authHeader?.startsWith("Bearer ")) {
    const accessToken = authHeader.replace("Bearer ", "").trim();
    const authClient = createSupabaseAuthClient();
    const adminClient = createSupabaseAdminClient();

    // Verify user token through Supabase auth to get stable user identity.
    const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
    if (authError || !authData.user) {
      throw new AuthorizationError("Invalid or expired authentication token.");
    }

    // Read tenant hint header when client specifies active tenant context.
    const requestedTenantId = hdrs.get("x-tenant-id") ?? undefined;
    let query = adminClient
      .from("tenant_memberships")
      .select("tenant_id, role")
      .eq("user_id", authData.user.id)
      .limit(1);

    // Scope membership lookup to requested tenant when header is present.
    if (requestedTenantId) {
      query = query.eq("tenant_id", requestedTenantId);
    }

    const { data: memberships, error: membershipError } = await query;
    if (membershipError || !memberships || memberships.length === 0) {
      throw new AuthorizationError("No tenant membership found for authenticated user.");
    }

    const membership = memberships[0];
    if (!isRole(membership.role)) {
      throw new ValidationError("Invalid role found in tenant membership.");
    }

    return {
      tenantId: membership.tenant_id,
      userId: authData.user.id,
      role: membership.role,
      idempotencyKey,
    };
  }

  // Fall back to explicit headers in local development mode.
  const tenantId = hdrs.get("x-tenant-id") ?? DEFAULT_TENANT_ID;
  const roleValue = hdrs.get("x-role") ?? DEFAULT_ROLE;

  // Validate role value before using it in authorization checks.
  if (!isRole(roleValue)) {
    throw new ValidationError("Invalid role supplied in request context.");
  }

  return { tenantId, role: roleValue, idempotencyKey };
}

// Enforce role-based authorization for route-level use cases.
export function requireRole(ctx: RequestContext, allowed: UserRole[]): void {
  // Reject request when role is not listed in allowed roles.
  if (!allowed.includes(ctx.role)) {
    throw new AuthorizationError();
  }
}

// Validate origin header for state-changing requests in non-dev mode.
export function requireTrustedOrigin(request: Request): void {
  // Skip strict origin check in local in-memory mode for developer convenience.
  if (isInMemoryDbEnabled()) {
    return;
  }

  const allowedAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!allowedAppUrl) {
    throw new ValidationError("NEXT_PUBLIC_APP_URL is required for origin validation.");
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    throw new AuthorizationError("Missing Origin header.");
  }

  const allowedOrigin = new URL(allowedAppUrl).origin;
  if (origin !== allowedOrigin) {
    throw new AuthorizationError("Untrusted request origin.");
  }
}

// Validate role value against supported RBAC set.
function isRole(value: string): value is UserRole {
  return value === "Admin" || value === "Inventory Manager" || value === "Viewer";
}
