/**
 * API response helpers for consistent error and success envelopes.
 */

import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DomainError } from "@/domain/errors";
import type { ApiResponse } from "@/shared/types";
import { generateId } from "@/shared/utils/id";

// Build a success JSON response with stable request id for traceability.
export function ok<T>(data: T, status = 200): NextResponse<ApiResponse<T>> {
  // Generate a request id even without upstream tracing integration.
  const requestId = generateId("req");

  return NextResponse.json(
    {
      ok: true,
      data,
      requestId,
    },
    { status },
  );
}

// Convert known error types into normalized API error responses.
export function fail(error: unknown): NextResponse<ApiResponse<never>> {
  // Generate a request id to help correlate logs with client failures.
  const requestId = generateId("req");

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: error.issues.map((issue) => issue.message).join("; "),
        },
        requestId,
      },
      { status: 400 },
    );
  }

  if (error instanceof DomainError) {
    // Map domain error codes to HTTP status values.
    const status =
      error.code === "NOT_FOUND"
        ? 404
        : error.code === "FORBIDDEN"
          ? 403
          : error.code === "IDEMPOTENCY_CONFLICT"
            ? 409
            : 400;

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: error.code,
          message: error.message,
        },
        requestId,
      },
      { status },
    );
  }

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
      requestId,
    },
    { status: 500 },
  );
}
