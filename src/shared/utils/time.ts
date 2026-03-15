/**
 * Time utility helpers to keep date handling consistent across modules.
 */

// Return current time in ISO format for persistence-friendly timestamps.
export function nowIso(): string {
  return new Date().toISOString();
}

// Return number of days between two ISO date strings.
export function daysBetween(startIso: string, endIso: string): number {
  // Parse both values once to avoid drift in repeated conversions.
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();

  // Convert millisecond delta to whole days for business rule checks.
  return Math.floor((end - start) / (1000 * 60 * 60 * 24));
}

// Return true when a timestamp is in the past relative to now.
export function isPast(dateIso: string): boolean {
  // Compare epoch values directly for simple and reliable expiry checks.
  return new Date(dateIso).getTime() < Date.now();
}
