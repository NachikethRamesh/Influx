/**
 * Reusable KPI cards for dashboard metrics.
 */

// Define one KPI item shape for typed rendering.
export interface KpiItem {
  label: string;
  value: string | number;
}

// Render KPI card list with consistent visual rhythm.
export function KpiGrid({ items }: { items: KpiItem[] }) {
  return (
    <div className="kpi-grid">
      {items.map((item) => (
        <article key={item.label} className="panel">
          <p className="kpi-label">{item.label}</p>
          <p className="kpi-value">{item.value}</p>
        </article>
      ))}
    </div>
  );
}
