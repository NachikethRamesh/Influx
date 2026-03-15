/**
 * Domain-specific error classes that map cleanly to API error responses.
 */

// Base domain error includes a stable code for response mapping.
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

// Raised when business rules reject an operation.
export class ValidationError extends DomainError {
  constructor(message: string) {
    super("VALIDATION_ERROR", message);
    this.name = "ValidationError";
  }
}

// Raised when an expected resource is missing.
export class NotFoundError extends DomainError {
  constructor(resource: string) {
    super("NOT_FOUND", `${resource} was not found.`);
    this.name = "NotFoundError";
  }
}

// Raised when caller role lacks required permission.
export class AuthorizationError extends DomainError {
  constructor(message = "You are not authorized to perform this action.") {
    super("FORBIDDEN", message);
    this.name = "AuthorizationError";
  }
}

// Raised when idempotency token was already processed.
export class IdempotencyConflictError extends DomainError {
  constructor(key: string) {
    super("IDEMPOTENCY_CONFLICT", `Idempotency key '${key}' has already been used.`);
    this.name = "IdempotencyConflictError";
  }
}
