/**
 * Reusable section container to keep page composition consistent.
 */

export function SectionCard({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="panel" style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
        <div>
          <h3 style={{ margin: 0 }}>{title}</h3>
          {subtitle ? <p style={{ margin: "4px 0 0", opacity: 0.75 }}>{subtitle}</p> : null}
        </div>
        {actions}
      </div>
      <div style={{ marginTop: 12 }}>{children}</div>
    </section>
  );
}
