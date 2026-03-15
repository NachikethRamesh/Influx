/**
 * ID generation utility.
 * UUID support is preferred, but we keep a deterministic fallback for environments
 * where crypto.randomUUID might not be available.
 */

// Build a random identifier string safe for public API payloads.
export function generateId(prefix: string): string {
  // Use native UUID generation when available for collision resistance.
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }

  // Fall back to time-based entropy when UUID is not available.
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${randomPart}`;
}
