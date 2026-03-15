/**
 * Reusable status badge component.
 */

// Map status values to visual class names.
const toneMap: Record<string, string> = {
  LOW: "badge badge-low",
  MEDIUM: "badge badge-mid",
  HIGH: "badge badge-high",
  INFO: "badge badge-low",
  WARNING: "badge badge-mid",
  CRITICAL: "badge badge-high",
};

// Render one status badge with graceful fallback styling.
export function StatusBadge({ value }: { value: string }) {
  const klass = toneMap[value.toUpperCase()] ?? "badge badge-mid";
  return <span className={klass}>{value}</span>;
}
