"use client";

/**
 * Shared application shell with navigation and content container.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

// Define nav items in one place for consistency across all pages.
const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/products", label: "Products" },
  { href: "/inventory", label: "Inventory" },
  { href: "/replenishment", label: "Replenishment" },
  { href: "/purchase-orders", label: "Purchase Orders" },
  { href: "/alerts", label: "Alerts" },
];

// Render shell layout around page-specific content.
export function AppShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="page-shell">
      <aside className="sidebar">
        <h1 className="brand">Influx</h1>
        <nav className="nav-list">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} className={`nav-link ${active ? "active" : ""}`}>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="content">
        <header style={{ marginBottom: 18 }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <p style={{ margin: "6px 0 0", opacity: 0.78 }}>{description}</p>
        </header>
        {children}
      </main>
    </div>
  );
}
